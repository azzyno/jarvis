/* ZÄHLER für Endpunkte ohne eigene Datenbank-Logik (chat, tts): Tagesgrenze und Nachweis der Gratis-Stufe.
   Fällt die Datenbank aus, zählt die laufende Instanz weiter; das Gespräch bleibt möglich, die Grenze gilt je Instanz. */
import pg from 'pg';
const E = process.env, URL0 = E.VERCEL_ENV === 'preview' ? '' : (E.POSTGRES_URL || E.DATABASE_URL || E.POSTGRES_URL_NON_POOLING || E.POSTGRES_PRISMA_URL || '');
let pool = null; const lokal = new Map(), q = async (s, a) => { if (!URL0) throw new Error('keine Datenbank'); if (!pool) { pool = new pg.Pool({ connectionString: URL0.replace(/[?&]sslmode=[^&]*/, ''), ssl: /localhost|127\.0\.0\.1/.test(URL0) ? false : { rejectUnauthorized: false }, max: 1, idleTimeoutMillis: 8000, connectionTimeoutMillis: 2500 }); pool.on('error', () => {}); } return (await pool.query(s, a)).rows; };
export const GRENZEN = { ki: 400, stimme: 500, ohr: 400 };
const heute = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' });
/** true, wenn der Aufruf erlaubt ist */
export async function zaehle(dienst) {
  const k = dienst + heute(), g = GRENZEN[dienst] || 200, l = (lokal.get(k) || 0) + 1; if (lokal.size > 20) lokal.clear(); lokal.set(k, l); if (l > g) return false;
  try { const r = await q("insert into jv_usage (tag, dienst, anzahl) values ((now() at time zone 'Europe/Zurich')::date, $1, 1) on conflict (tag, dienst) do update set anzahl = jv_usage.anzahl + 1 returning anzahl::int n", [dienst]); return r[0].n <= g; } catch (e) { return true; }
}
/** Google nennt bei erreichtem Kontingent die Stufe. Damit steht fest, dass nichts verrechnet wird. */
export async function beleg(status, text) { if (status !== 429 || !/free[_ -]?tier/i.test(String(text || ''))) return; try { await q("insert into jv_settings (k, v) values ('ki_beleg', $1) on conflict (k) do update set v = excluded.v", [JSON.stringify({ am: Date.now(), quelle: 'Kontingent-Meldung' })]); } catch (e) {} }
