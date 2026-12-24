/* TRESOR · Schlüsselverwaltung und Umstellung der Verschlüsselung.
   Schreibschlüssel, in dieser Reihenfolge: VAULT_KEY aus der Umgebung, eigener Schlüssel (Geheimnisspeicher der Datenbank, sonst doppelte Hülle), aus dem Datenbank-Passwort abgeleitet.
   – Der eigene Schlüssel entsteht im Server durch Zufall. Er wird nie ausgegeben, nie protokolliert und nie in einer eigenen Tabelle abgelegt.
   – Gelesen wird mit jedem bekannten Schlüssel. AES-GCM erkennt den falschen Schlüssel sicher.
   – Umgestellt wird in einer einzigen Transaktion mit Sicherungskopie davor und Gegenprobe jeder Zeile. Ein Fehler, und nichts ändert sich.
   Doppelte Hülle: Der Zufallsschlüssel liegt nur verschlüsselt in der Datenbank, einmal unter dem Datenbank-Passwort und einmal unter dem Gemini-Schlüssel des Servers. Ändert sich eines von beiden, öffnet das andere, und die fehlende Hülle wird neu gemacht. Dazu zwei Hüllen, die von keinem Zugang abhängen: der Wiederherstellungscode des Boss und sein Face ID (WebAuthn PRF). Ändern sich Passwort und KI-Schlüssel gleichzeitig, bleibt der Tresor gesperrt statt verloren und öffnet mit einem von beiden.
   Ehrlich: Wer das Datenbank-Passwort hat, kann auch den Geheimnisspeicher lesen. Gewonnen ist, dass ein neues Passwort keine Daten mehr unlesbar macht und dass Kopien der Tabellen ohne die Datenbank wertlos sind. */
import crypto from 'node:crypto';
const NAME = 'jarvis_tresor_v1', SICHERUNG = 'jv_baktresor_', MUSTER = /v1\.[A-Za-z0-9+/]{38,}={0,2}/g;
const auf = (b, k) => { const d = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); };
const zu = (t, k) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv), x = Buffer.concat([c.update(String(t), 'utf8'), c.final()]); return 'v1.' + Buffer.concat([iv, c.getAuthTag(), x]).toString('base64'); };
const id = s => '"' + String(s).replace(/"/g, '""') + '"';

export function makeTresor({ q, pool, E, passwort, now = () => Date.now() }) {
  let umgebung = null, abgeleitet = null, eigen = null, aktiv = false, geladen = 0, weg = 'huelle', gesperrt = false;
  const ausUmgebung = () => { const raw = String(E.VAULT_KEY || '').trim(); if (raw.length < 32) return null; return umgebung || (umgebung = crypto.createHash('sha256').update(Buffer.from(raw, /^[A-Za-z0-9+/=]{40,}$/.test(raw) ? 'base64' : 'utf8')).digest()); };
  const ausPasswort = () => { if (abgeleitet) return abgeleitet; const pw = passwort(); if (!pw) return null; return (abgeleitet = crypto.scryptSync(pw, 'jarvis-omega-tresor-v1', 32)); };
  const schreib = () => { if (gesperrt) throw new Error('Tresor gesperrt: Bitte mit Face ID oder Wiederherstellungscode öffnen'); const k = ausUmgebung() || (aktiv && eigen) || ausPasswort(); if (!k) throw new Error('kein Schlüssel'); return k; };
  const alle = () => [ausUmgebung(), eigen, ausPasswort()].filter(Boolean);
  const lies = b => { let f; const s = schreib(); for (const k of [s, ...alle().filter(k => k !== s)]) try { return auf(b, k); } catch (e) { f = e; } throw f; };
  const enc = t => zu(t, schreib()), dec = s => (!s || !String(s).startsWith('v1.') ? s : lies(Buffer.from(String(s).slice(3), 'base64')));
  const marke = (t, k) => crypto.createHmac('sha256', k).update(String(t).trim().toLowerCase()).digest('hex').slice(0, 40), tag = t => marke(t, schreib());
  const speicher = async () => (await q("select to_regclass('vault.decrypted_secrets') is not null as da"))[0].da;
  const huellen = () => [['db', passwort()], ['server', String(E.GEMINI_KEY || '').trim()]].filter(([, g]) => g && g.length > 5).map(([n, g]) => [n, crypto.scryptSync(g, 'jarvis-huelle-' + n, 32)]);
  const lies_h = async () => { const r = await q("select v from jv_settings where k = 'tresor_huelle'"); return r.length ? JSON.parse(r[0].v) : null; }, schreib_h = L => q("insert into jv_settings (k, v) values ('tresor_huelle', $1) on conflict (k) do update set v = excluded.v", [JSON.stringify(L)]), h1 = (k, h) => zu(k.toString('base64'), h).replace(/^v1\./, 'h1.'), aufH = (w, h) => { try { const b = Buffer.from(auf(Buffer.from(String(w).slice(3), 'base64'), h), 'base64'); return b.length === 32 ? b : null; } catch (e) { return null; } };
  /** Hüllen für die Zugänge des Servers erneuern; Code und Face ID bleiben stehen */
  async function packe(k) { await schreib_h({ ...((await lies_h()) || {}), ...Object.fromEntries(huellen().map(([n, h]) => [n, h1(k, h)])) }); }
  async function ausHuelle() { const L = await lies_h(); if (!L) return null; const H = huellen(); let k = null, zahl = 0; for (const [n, h] of H) if (L[n]) { const b = aufH(L[n], h); if (b) { k = b; zahl++; } } if (k && zahl < H.length) await packe(k); return k; }
  const ausCode = c => crypto.scryptSync(String(c).toUpperCase().replace(/[^A-Z2-9]/g, ''), 'jarvis-wiederherstellung-1', 32, { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }), ausFace = p => { const b = Buffer.from(String(p || ''), 'base64url'); return b.length === 32 ? Buffer.from(crypto.hkdfSync('sha256', b, 'jarvis-face', 'tresor', 32)) : null; };
  /** Neuer Wiederherstellungscode, 160 Bit. Wird genau einmal gezeigt; gespeichert ist nur die Hülle. Der alte gilt danach nicht mehr. */
  async function code() { if (!aktiv || !eigen || gesperrt) throw new Error('Dafür muss der Tresor offen sein'); const Z = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', c = [...crypto.randomBytes(32)].map(b => Z[b & 31]).join('').replace(/(.{4})(?=.)/g, '$1-'); await schreib_h({ ...((await lies_h()) || {}), code: h1(eigen, ausCode(c)), code_am: new Date(now()).toISOString() }); return c; }
  /** Face ID als weitere Hülle hinterlegen */
  async function face(p) { const h = ausFace(p); if (!h) return { ok: false }; const L = (await lies_h()) || {}; if (gesperrt) return oeffne({ prf: p }); if (!aktiv || !eigen) return { ok: false }; if (!(L.face && aufH(L.face, h))) await schreib_h({ ...L, face: h1(eigen, h), face_am: new Date(now()).toISOString() }); return { ok: true, face: true }; }
  /** Gesperrten Tresor öffnen; danach sind die Hüllen für die neuen Zugänge wieder da */
  async function oeffne({ code: c, prf }) { const L = (await lies_h()) || {}, k = c && L.code ? aufH(L.code, ausCode(c)) : prf && L.face && ausFace(prf) ? aufH(L.face, ausFace(prf)) : null; if (!k) return { ok: false }; eigen = k; gesperrt = false; await packe(k); geladen = 0; await lade(true); return { ok: true, offen: true }; }
  const sicherungen = async () => { const L = (await lies_h()) || {}; return { code: L.code_am || null, face: L.face_am || null }; };
  const hole = async () => { const s = await ausSpeicher(); if (s) return s; const k = await ausHuelle(); if (k && await speicher()) await q('select vault.create_secret($1, $2, $3)', [k.toString('base64'), NAME, 'JARVIS Tresor']).catch(() => {}); /* nach einem Umzug: der geöffnete Schlüssel kommt zusätzlich in den Geheimnisspeicher */ return k; };
  async function ausSpeicher() { if (!(await speicher())) return null; weg = 'geheimnisspeicher'; const r = await q('select decrypted_secret s from vault.decrypted_secrets where name = $1', [NAME]); if (!r.length) return null; const b = Buffer.from(String(r[0].s || ''), 'base64'); return b.length === 32 ? b : null; }
  /** vor jeder Anfrage; fragt höchstens alle 20 Sekunden nach, ob umgestellt wurde */
  async function lade(frisch = false) { if (ausUmgebung() && geladen || !gesperrt && !frisch && now() - geladen < 20000) return; const r = await q("select v from jv_settings where k = 'tresor'"); const an = r.length > 0 && JSON.parse(r[0].v).aktiv === true; if (an && !eigen) { eigen = await hole(); gesperrt = !eigen; } else if (!an) gesperrt = false; aktiv = an; geladen = now(); }
  /** Schlüssel anlegen, falls möglich. Er wird erst mit umstellen() benutzt. */
  async function anlegen() {
    if (ausUmgebung()) return { ok: true, art: 'umgebung' };
    try { if (!(await speicher())) await q('create extension if not exists supabase_vault cascade'); } catch (e) {}
    const S = await speicher(); try { eigen = await hole(); if (!eigen) { const k = crypto.randomBytes(32); if (S) { try { await q('select vault.create_secret($1, $2, $3)', [k.toString('base64'), NAME, 'JARVIS Tresor']); } catch (e) { if (!/unique|duplicate/i.test(e.message)) throw e; } } else { if (huellen().length < 2) return { ok: false, grund: 'Für die doppelte Hülle fehlt ein zweites Geheimnis auf dem Server' }; await packe(k); } eigen = await hole(); } } catch (e) { return { ok: false, grund: 'Schlüssel nicht angelegt: ' + String(e.message).slice(0, 80) }; }
    return eigen ? { ok: true, art: weg } : { ok: false, grund: 'Schlüssel nicht lesbar' };
  }
  const spalten = async c => (await c.query("select c.table_name t, c.column_name s, c.data_type d from information_schema.columns c join pg_tables p on p.schemaname = c.table_schema and p.tablename = c.table_name where c.table_schema = current_schema() and c.table_name like 'jv\\_%' and c.table_name not like 'jv\\_bak%' and c.data_type in ('text','jsonb','json') and c.is_generated = 'NEVER' order by 1, c.ordinal_position")).rows;
  /** Läuft über jeden verschlüsselten Wert. schreiben=false ist der Probelauf: liest und verschlüsselt alles im Speicher, ändert nichts. */
  async function gang(c, ziel, schreiben, sichern = schreiben) {
    const Z = { tabellen: 0, zeilen: 0, werte: 0, schon_neu: 0, unlesbar: 0, unlesbar_in: {} }, T = new Map(); for (const x of await spalten(c)) T.set(x.t, [...(T.get(x.t) || []), x]);
    if (schreiben) for (const t of T.keys()) await c.query(`lock table ${id(t)} in share row exclusive mode`);
    for (const [t, S] of T) { const R = (await c.query(`select ctid::text as _ort, ${S.map(x => `${id(x.s)}::text as ${id(x.s)}`).join(', ')} from ${id(t)} where ${S.map(x => `${id(x.s)}::text like '%v1.%'`).join(' or ')}`)).rows; if (!R.length) continue; Z.tabellen++;
      if (sichern) { await c.query(`create table ${id(SICHERUNG + t)} as table ${id(t)}`); await c.query(`alter table ${id(SICHERUNG + t)} enable row level security`); for (const r of ['anon', 'authenticated']) if ((await c.query('select 1 from pg_roles where rolname = $1', [r])).rows.length) await c.query(`revoke all on ${id(SICHERUNG + t)} from ${r}`); }
      for (const r of R) { const neu = {}; for (const x of S) { const alt = r[x.s]; if (!alt || !alt.includes('v1.')) continue; const n = alt.replace(MUSTER, w => { const b = Buffer.from(w.slice(3), 'base64'); try { auf(b, ziel); Z.schon_neu++; return w; } catch (e) {} let klar; try { klar = lies(b); } catch (e) { Z.unlesbar++; Z.unlesbar_in[t] = (Z.unlesbar_in[t] || 0) + 1; return w; } const y = zu(klar, ziel); if (auf(Buffer.from(y.slice(3), 'base64'), ziel) !== klar) throw new Error('Gegenprobe gescheitert'); Z.werte++; return y; }); if (n !== alt) neu[x.s] = [n, x.d]; }
        if (t === 'jv_memories' && r.thema) { let k = null; try { k = String(r.thema).startsWith('v1.') ? lies(Buffer.from(r.thema.slice(3), 'base64')) : r.thema; } catch (e) {} if (k != null) neu.thema_tag = [marke(k, ziel), 'text']; }
        const K = Object.keys(neu); if (!K.length) continue; Z.zeilen++; if (schreiben) { const u = await c.query(`update ${id(t)} set ${K.map((k, i) => `${id(k)} = $${i + 2}::${neu[k][1]}`).join(', ')} where ctid = $1::tid`, [r._ort, ...K.map(k => neu[k][0])]); if (u.rowCount !== 1) throw new Error('Zeile nicht gefunden'); } }
    } return Z;
  }
  async function probe() { const a = await anlegen(); if (!a.ok) return a; const c = await pool().connect(); try { return { ok: true, art: a.art, aktiv, ...(await gang(c, ausUmgebung() || eigen, false)) }; } finally { c.release(); } }
  async function umstellen() {
    const a = await anlegen(); if (!a.ok) return a; const ziel = ausUmgebung() || eigen, c = await pool().connect(); let Z;
    try { await c.query('begin'); await c.query('select pg_advisory_xact_lock(20261224)'); const w = (await c.query("select v from jv_settings where k = 'tresor'")).rows; if (w.length && JSON.parse(w[0].v).aktiv) { /* Nachzügler: Werte, die eine noch laufende Instanz mit dem alten Schlüssel schrieb */ Z = await gang(c, ziel, true, false); await c.query('commit'); return { ok: true, schon: true, art: a.art, ...Z }; }
      Z = await gang(c, ziel, true); if (Z.unlesbar) throw new Error(`${Z.unlesbar} Werte waren schon vorher unlesbar, nichts geändert`);
      const G = await gang(c, ziel, false); if (G.werte || G.unlesbar || G.schon_neu !== Z.werte + Z.schon_neu) throw new Error('Gegenprobe nach dem Schreiben gescheitert');
      await c.query("insert into jv_settings (k, v) values ('tresor', $1) on conflict (k) do update set v = excluded.v", [JSON.stringify({ aktiv: true, am: new Date(now()).toISOString(), art: a.art })]); await c.query('commit'); }
    catch (e) { await c.query('rollback').catch(() => {}); return { ok: false, grund: String(e.message).slice(0, 160) }; } finally { c.release(); }
    geladen = 0; await lade(true); return { ok: true, art: a.art, ...Z };
  }
  return { enc, dec, tag, lade, anlegen, probe, umstellen, code, face, oeffne, sicherungen, gesperrt: () => gesperrt, art: () => (gesperrt ? 'gesperrt' : ausUmgebung() ? 'umgebung' : aktiv ? weg : 'passwort') };
}
