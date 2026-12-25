/* JARVIS auf Supabase Edge Functions. Derselbe Servercode wie auf Vercel (api/), nur die Hülle ist neu:
   – Schlüssel kommen aus dem Geheimnisspeicher der Datenbank, bevor der Code geladen wird.
   – Anfragen und Antworten werden zwischen Web-Standard und Node-Form übersetzt, auch als laufender Strom.
   – Öffentliche Antworten mit s-maxage werden zwischengespeichert, das übernahm bisher Vercel. */
import process0 from 'node:process';
import { Buffer } from 'node:buffer';
import pg from 'pg';
import { makeUmzug, speicher, GEHEIM, ABSENDER } from '../../api/_umzug.js';
// deno-lint-ignore no-explicit-any
type A = any;
const D = (globalThis as A).Deno, DB = D.env.get('SUPABASE_DB_URL') || '', BASIS = D.env.get('JARVIS_BASIS') || `${D.env.get('SUPABASE_URL')}/functions/v1/jarvis/`;
const env: A = { POSTGRES_URL: DB, JARVIS_API_BASE: BASIS, JARVIS_ORT: 'supabase' }; if (D.env.get('EXTRA_ORIGIN')) env.EXTRA_ORIGIN = D.env.get('EXTRA_ORIGIN');
(globalThis as A).process = new Proxy(process0, { get: (t: A, k) => (k === 'env' ? env : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) }); (globalThis as A).Buffer ??= Buffer;
const pool = new pg.Pool({ connectionString: DB.replace(/[?&]sslmode=[^&]*/, ''), ssl: /localhost|127\.0\.0\.1/.test(DB) ? false : { rejectUnauthorized: false }, max: 2, idleTimeoutMillis: 10000 }); pool.on('error', () => {});
const q = async (s: string, a: A[] = []) => (await pool.query(s, a)).rows, G = speicher(q);

const LADE: Record<string, () => Promise<A>> = { os: () => import('../../api/os.js'), chat: () => import('../../api/chat.js'), flights: () => import('../../api/flights.js'), news: () => import('../../api/news.js'), quotes: () => import('../../api/quotes.js'), route: () => import('../../api/route.js'), sats: () => import('../../api/sats.js'), 'saxo-token': () => import('../../api/saxo-token.js'), search: () => import('../../api/search.js'), tts: () => import('../../api/tts.js'), weather: () => import('../../api/weather.js'), webcams: () => import('../../api/webcams.js') };
let bereit: Promise<void> | null = null;
const start = () => bereit ??= (async () => { for (const n of GEHEIM) { const v = await G.lies('jarvis_env_' + n); if (v) env[n] = v; } await q('create table if not exists jv_zwischen (k text primary key, bis timestamptz not null, typ text, v text not null); alter table jv_zwischen enable row level security'); })().catch(e => { bereit = null; throw e; });

export function huelle(kopf: Record<string, string>) {
  let code = 200, weg = false, zu = false, c: A = null, fertig!: (r: Response) => void; const H = new Headers(kopf), antwort = new Promise<Response>(r => (fertig = r)), horcher: A = {}, enc = new TextEncoder();
  const bytes = (x: A) => (typeof x === 'string' ? enc.encode(x) : x instanceof Uint8Array ? x : enc.encode(String(x)));
  const strom = () => { if (weg) return; weg = true; fertig(new Response(new ReadableStream({ start(k) { c = k; }, cancel() { zu = true; (horcher.close || []).forEach((f: A) => f()); } }), { status: code, headers: H })); };
  const voll = (b: A) => { if (weg) { if (b != null && !zu) c.enqueue(bytes(b)); if (!zu) { zu = true; c.close(); } } else { weg = zu = true; fertig(new Response(b == null || [204, 304].includes(code) ? null : bytes(b), { status: code, headers: H })); } (horcher.finish || []).forEach((f: A) => f()); return res; };
  const res: A = { get headersSent() { return weg; }, get writableEnded() { return zu; }, get statusCode() { return code; }, set statusCode(n) { code = n; }, status(n: number) { code = n; return res; }, setHeader(n: string, v: A) { if (!weg) H.set(n, Array.isArray(v) ? v.join(', ') : String(v)); return res; }, getHeader: (n: string) => H.get(n), removeHeader: (n: string) => H.delete(n), writeHead(n: number, h: A = {}) { code = n; for (const k in h) H.set(k, h[k]); return res; }, flushHeaders: strom, write(x: A) { strom(); if (!zu) c.enqueue(bytes(x)); return true; }, end: (b: A) => voll(b), send(b: A) { return b && typeof b === 'object' && !(b instanceof Uint8Array) ? res.json(b) : voll(b); }, json(o: A) { if (!H.has('content-type')) H.set('Content-Type', 'application/json; charset=utf-8'); return voll(JSON.stringify(o)); }, redirect(a: A, b: A) { const [n, u] = typeof a === 'number' ? [a, b] : [307, a]; code = n; H.set('Location', u); return voll(null); }, on(n: string, f: A) { (horcher[n] ??= []).push(f); return res; }, once: (n: string, f: A) => res.on(n, f) }; return { res, antwort };
}
const json = (o: A, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

async function bediene(r: Request): Promise<Response> {
  const u = new URL(r.url), name = u.pathname.split('/').filter(Boolean).pop() || '';
  if (name === 'umzug' && D.env.get('JARVIS_UMZUG_OFFEN') !== 'ja') { /* Umzug abgeschlossen am 25.12.2026: Empfänger zu, sein privater Schlüssel gelöscht */ await q("delete from vault.secrets where name = 'jarvis_umzug'").catch(() => {}); return json({ error: 'Umzug abgeschlossen' }, 410); }
  if (name === 'umzug') { try { const os = await start().then(LADE.os); await os.anlegen(); const U = makeUmzug({ q, pool: () => pool, E: env, geheimnis: G, von: D.env.get('JARVIS_ABSENDER') || ABSENDER }); if (r.method === 'GET') return json(await U.bereit()); const b = await r.json(), a = await U.empfange(b); if (b.fertig) D.exit ? (bereit = null) : 0; return json(a); } catch (e) { return json({ error: String((e as Error).message).slice(0, 200) }, 400); } }
  if (!Object.hasOwn(LADE, name)) return json({ error: 'Unbekannt' }, 404); await start();
  const headers: A = Object.fromEntries(r.headers), query: A = {}; for (const [k, v] of u.searchParams) query[k] = k in query ? [query[k], v].flat() : v;
  const teilbar = r.method === 'GET' && name !== 'os', k = name + u.search, mit = headers.origin || ''; if (teilbar) { const [z] = await q('select typ, v from jv_zwischen where k = $1 and bis > now()', [k]).catch(() => []); if (z) { const h: A = { 'Content-Type': z.typ, 'X-Zwischenspeicher': 'ja', Vary: 'Origin' }; const { cors } = await import('../../api/_geo.js'); cors({ headers }, { setHeader: (a: string, b: string) => (h[a] = b) }); return new Response(z.v, { headers: h }); } }
  let body: A; if (!['GET', 'HEAD'].includes(r.method)) { const t = await r.text(); if (t.length > 4.5e6) return json({ error: 'Zu gross' }, 413); try { body = /json/.test(headers['content-type'] || '') ? (t ? JSON.parse(t) : {}) : t; } catch { return json({ error: 'Kein gültiges JSON' }, 400); } }
  const { res, antwort } = huelle({}), req = { method: r.method, headers, query, body, url: u.pathname + u.search, socket: { remoteAddress: '' }, on() {} }, m = await LADE[name](); Promise.resolve(m.default(req, res)).catch(e => { console.error(name, String(e?.message).slice(0, 160)); if (!res.writableEnded) res.status(500).json({ error: 'Serverfehler' }); });
  const a = await antwort, s = /s-maxage=(\d+)/.exec(a.headers.get('cache-control') || ''); if (teilbar && a.status === 200 && s && /json|text/.test(a.headers.get('content-type') || '')) { const v = await a.clone().text(); if (v.length < 1.5e6) await q("insert into jv_zwischen (k, bis, typ, v) values ($1, now() + $2 * interval '1 second', $3, $4) on conflict (k) do update set bis = excluded.bis, typ = excluded.typ, v = excluded.v", [k, Math.min(86400, +s[1]), a.headers.get('content-type'), v]).catch(() => {}); if (Math.random() < .02) await q('delete from jv_zwischen where bis < now()').catch(() => {}); } void mit; return a;
}
D.serve({ port: +(D.env.get('PORT') || 8000) }, (r: Request) => bediene(r).catch(e => { console.error(String(e?.message).slice(0, 200)); return json({ error: 'Server nicht bereit' }, 503); }));
