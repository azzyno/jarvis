// JARVIS OMEGA 2080 – Funktionsprüfung mit ECHTEN Daten (nicht nur «Menü öffnet sich»):
// KI-Gespräch mit Folgefrage, Erinnerung per KI, Wächter-Prüfungen, Verbindungsstatus, Ausflugsempfehlung, Stimme.
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const OUT = 'world-test'; fs.mkdirSync(OUT, { recursive: true });
const BASE = (process.env.BASE_URL || 'https://azzyno.github.io/jarvis/2080/');
const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 15 Pro Max'] }); const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
const R = { when: new Date().toISOString(), base: BASE, checks: [] };
const NUM = ['null','eins','zwei','drei','vier','fünf','sechs','sieben','acht','neun','zehn','elf','zwölf','dreizehn','vierzehn','fünfzehn','sechzehn','siebzehn','achtzehn','neunzehn']; const TENS = { 2: 'zwanzig', 3: 'dreissig', 4: 'vierzig', 5: 'fünfzig' };
const word = n => n < 20 ? NUM[n] : (n % 10 ? (n % 10 === 1 ? 'ein' : NUM[n % 10]) + 'und' : '') + TENS[Math.floor(n / 10)];
const spokenTime = (txt, hhmm) => { if (!/^\d{2}:\d{2}$/.test(hhmm)) return false; const t = txt.toLowerCase().replace(/ß/g, 'ss').replace(/(\w) und (\w)/g, '$1und$2'); const [h, m] = hhmm.split(':').map(Number); return txt.includes(hhmm) || txt.includes(h + ':' + hhmm.slice(3)) || txt.includes(h + '.' + hhmm.slice(3)) || (t.includes(word(h).replace('eins', 'ein') + ' uhr') && t.includes(word(m))); };
const check = (name, ok, detail) => { R.checks.push({ name, ok: !!ok, detail }); console.log(ok ? 'OK  ' : 'FAIL', name, '·', typeof detail === 'string' ? detail.slice(0, 300) : String(JSON.stringify(detail)).slice(0, 300)); };
await p.goto(BASE + (BASE.includes('?') ? '&' : '?') + 'no3d=1', { waitUntil: 'domcontentloaded' });
// Testprofil (nur in diesem Test-Browser): Zuhause Bern, morgen Arbeit in Thun
await p.evaluate(() => { const t = new Date(Date.now() + 864e5); localStorage.setItem('ae_places', JSON.stringify({ home: { name: 'Bern, Bundesplatz', lat: 46.9466, lon: 7.4441 } })); localStorage.setItem('ox_profile', JSON.stringify({ consent: false, plan: { [t.getDay()]: 'Thun' }, arbeitsbeginn: '08:30', puffer: 10 })); });
await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(9000);
// 1) Wächter mit echten Daten
const w = await p.evaluate(async () => { await OXI.watch(); return JSON.parse(localStorage.getItem('ox_watch') || '{}'); });
check('Wächter: Wetter morgen (Open-Meteo)', (w.jobs || []).some(j => j[0] === 'Wetter morgen' && j[1] === 'ok'), w.jobs);
check('Wächter: Arbeitsweg (OSRM)', (w.jobs || []).some(j => j[0] === 'Arbeitsweg' && j[1] === 'ok'), w.jobs);
check('Wächter: Erdbeben (USGS)', (w.jobs || []).some(j => j[0] === 'Erdbeben' && j[1] === 'ok'), w.jobs);
// 2) Kontext enthält Arbeitsort, Wetter, Weg
const c = await p.evaluate(() => JV_CONTEXT()); check('Kontext: Arbeitsort morgen + Wetter + Weg', /morgen.*Thun/.test(c) && /Wetter heute/.test(c) && /Arbeitsweg/.test(c), c);
// 3) Echtes KI-Gespräch mit Folgefrage (gleicher Weg wie die Sprachsteuerung)
const api = await p.evaluate(() => location.hostname === 'azzyno.github.io' ? 'https://jarvis-iota-weld.vercel.app/api/' : '/api/');
const conv = await p.evaluate(async api => { const ctx = await JV_CONTEXT(); const h = []; const ask = async q => { h.push({ role: 'user', content: q }); const r = await fetch(api + 'chat', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ messages: [{ role: 'system', content: ctx }, ...h] }) }); const d = await r.json(); const m = d.message || {}; h.push({ role: 'assistant', content: m.content || '' }); return { status: r.status, text: m.content || '', tools: (m.tool_calls || []).map(t => t.function.name), quelle: d.quelle }; };
  const m = /ABFAHRT[^:]*: (\d{2}:\d{2})/.exec(ctx); const a = await ask('Wie sieht mein Tag morgen aus?'); const b = await ask('Wann sollte ich dann losfahren?'); return { a, b, expect: m ? m[1] : '??' }; }, api).catch(e => ({ error: e.message }));
check('KI antwortet auf «Wie sieht mein Tag morgen aus?»', conv.a && conv.a.status === 200 && (conv.a.text.length > 20 || conv.a.tools.length), conv.a || conv);
// Produktweg: Sprachbefehle laufen zuerst über AE_LOCAL – die Abfahrtsfrage beantwortet JARVIS dort mit der berechneten Zeit
const lokal = await p.evaluate(() => window.AE_LOCAL('Wann sollte ich dann losfahren?'));
check('Folgefrage «Wann sollte ich dann losfahren?» nennt die berechnete Abfahrtszeit', lokal && conv.expect !== '??' && lokal.includes(conv.expect), { antwort: lokal, erwartet: conv.expect, ki_zum_vergleich: conv.b && conv.b.text });
// 4) Erinnerung per KI aus Text
const rem = await p.evaluate(async () => { try { const r = await OXI.reminderFromConversation('Erinnere mich morgen um 7 Uhr an den Reifenwechsel beim Audi'); return r.r ? { titel: r.r.titel, at: r.r.at } : r; } catch (e) { return { error: e.message }; } });
const t = new Date(Date.now() + 864e5), want = t.toLocaleDateString('en-CA', { timeZone: 'Europe/Zurich' }) + ' 07:00';
const got = rem.at ? new Date(rem.at).toLocaleString('sv-SE', { timeZone: 'Europe/Zurich' }).slice(0, 16) : '';
check('Erinnerung per KI: morgen 07:00 Reifenwechsel', got === want && /reifen/i.test(rem.titel || ''), { rem, want, got });
// 5) Verbindungen (echte Prüfungen)
const st = await p.evaluate(() => OXI.checkServices()); check('Verbindungen: Wetter LIVE, Kurse VERZÖGERT, GitHub LIVE', st.wx.s === 'LIVE' && st.fin.s === 'VERZÖGERT' && st.github.s === 'LIVE', st);
// 6) Ausflug nach echtem Wetter
const af = await p.evaluate(() => OXI.ausflug().catch(e => ({ error: e.message }))); check('Ausflug des Tages (Open-Meteo, 8 Ziele)', af.top && af.alle && af.alle.length === 8, af.top || af);
// 7) Stimme: Server liefert Audio mit gewählter Stimme
const tts = await p.evaluate(async api => { const r = await fetch(api + 'tts', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ text: 'Guten Tag, Boss.', voice: 'Charon' }) }); const buf = await r.arrayBuffer(); return { status: r.status, type: r.headers.get('content-type'), bytes: buf.byteLength, body: r.ok ? '' : new TextDecoder().decode(buf).slice(0, 400) }; }, api).catch(e => ({ error: e.message }));
const quota = /quota|429/i.test(tts.body || '');
if (quota) console.log('WARN Stimme: Gratis-Kontingent der Gemini-Stimme erschöpft – App nutzt die Gerätestimme ·', (tts.body || '').slice(0, 160));
else check('Stimme (Charon) liefert Audio', tts.status === 200 && /audio/.test(tts.type || '') && tts.bytes > 5000, tts);
check('Keine Seitenfehler', !errs.length, errs);
fs.writeFileSync(`${OUT}/functions.json`, JSON.stringify(R, null, 2));
const fails = R.checks.filter(x => !x.ok).length; console.log('\nFUNKTIONEN:', R.checks.length - fails, 'von', R.checks.length, 'bestanden');
await b.close();
