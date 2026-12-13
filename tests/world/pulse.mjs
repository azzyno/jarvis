// PULSE-Test: echte Quellen (Open-Meteo, Aare.guru, Nager.Date, Nachrichten, Kurse, USGS), Darstellung im Life-Bereich, iPhone.
import { webkit, chromium, devices } from 'playwright'; import fs from 'node:fs';
const OUT = 'world-test/pulse'; fs.mkdirSync(OUT, { recursive: true });
const URL0 = (process.env.BASE_URL || 'http://localhost:8080/2080.html') + '?no3d=1&test=1&world=life';
let fail = 0; const R = [];
for (const [eng, dev] of [['webkit', 'iPhone 15 Pro Max'], ['chromium', null]]) {
  const b = await (eng === 'webkit' ? webkit : chromium).launch(); const ctx = await b.newContext(dev ? { ...devices[dev], locale: 'de-CH', timezoneId: 'Europe/Zurich' } : { viewport: { width: 1440, height: 900 }, locale: 'de-CH', timezoneId: 'Europe/Zurich' });
  await ctx.addInitScript(() => { try { localStorage.setItem('ox_profile', JSON.stringify({ consent: true, interessen: 'Autos, Kurdistan, Musik', arbeitsbeginn: '08:30', plan: {} })); } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  await p.goto(URL0, { waitUntil: 'domcontentloaded' });
  const L = await p.evaluate(async () => { for (let i = 0; i < 60 && !window.PULSE; i++) await new Promise(r => setTimeout(r, 250)); return await PULSE.run(true); });
  await p.waitForTimeout(1500); await p.evaluate(() => { const w = document.querySelector('.px-wrap'); if (w) w.scrollIntoView(); });
  await p.screenshot({ path: `${OUT}/${eng}.png` });
  const mood = await p.evaluate(() => [document.body.dataset.mood, getComputedStyle(document.body).getPropertyValue('--mood1')]);
  const okSrc = L.quellen.filter(q => q.ok).length, ok = okSrc >= 4 && mood[0] && !errs.length;
  if (!ok) fail++; R.push({ eng, ok, mood, quellen: L.quellen, items: L.items.map(i => `${i.status} ${i.titel}: ${i.text} [${i.quelle}]`), errs });
  console.log(ok ? 'OK  ' : 'FAIL', eng, 'Stimmung', mood.join(' '), '· Quellen', L.quellen.map(q => q.n + (q.ok ? '✓' : '✕ ' + q.err)).join(', ')); L.items.forEach(i => console.log('   ·', i.status, i.titel, '–', i.text.slice(0, 120), '[' + i.quelle + ']'));
  if (errs.length) console.log('   Fehler:', errs.join(' | '));
  await b.close();
}
fs.writeFileSync(OUT + '/report.json', JSON.stringify(R, null, 2)); console.log('PULSE:', R.length - fail, 'von', R.length); process.exit(fail ? 1 : 0);
