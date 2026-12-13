// GARAGE-Test: echtes Rendering im Browser, mehrere Ansichten, Licht/Nacht, iPhone + Desktop, WebKit + Chromium.
import { chromium, webkit, devices } from 'playwright'; import fs from 'node:fs';
const OUT = 'world-test/garage'; fs.mkdirSync(OUT, { recursive: true });
const URL0 = (process.env.BASE_URL || 'http://localhost:8080/2080.html') + '?no3d=1&test=1&world=garage';
const R = { runs: [] }; let fail = 0;
for (const [eng, dev] of [['webkit', 'iPhone 15 Pro Max'], ['chromium', 'iPhone 15 Pro Max'], ['chromium', null]]) {
  const b = await (eng === 'webkit' ? webkit : chromium).launch(eng === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
  const ctx = await b.newContext(dev ? { ...devices[dev] } : { viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_|40[34]/.test(m.text())) errs.push('console ' + m.text().slice(0, 200)); });
  await p.goto(URL0, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(9000);
  const tag = eng + '-' + (dev ? 'iphone' : 'desktop'); const shots = [];
  for (const [k, act] of [['hero', null], ['front', null], ['side', null], ['rear', null], ['wheel', null], ['top', null], ['nacht', 'night'], ['licht', 'lights']]) {
    await p.evaluate(([k, act]) => { const G = GARAGE.api; if (!G) return; if (act === 'night') { G.view('hero'); G.setNight(true); } else if (act === 'lights') { G.setNight(false); G.view('light'); G.setLights(true); } else G.view(k); }, [k, act]);
    await p.waitForTimeout(k === 'hero' ? 3000 : 4500);
    const f = `${OUT}/${tag}-${k}.png`; await p.screenshot({ path: f }); shots.push(f);
  }
  const st = await p.evaluate(() => GARAGE.api ? GARAGE.api.state : null);
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const ok = st && !errs.length && ow <= 1; if (!ok) fail++;
  R.runs.push({ tag, ok, state: st, overflow: ow, errors: errs }); console.log(ok ? 'OK  ' : 'FAIL', tag, JSON.stringify({ st, ow, errs }).slice(0, 400));
  await b.close();
}
fs.writeFileSync(OUT + '/report.json', JSON.stringify(R, null, 2)); console.log('GARAGE:', R.runs.length - fail, 'von', R.runs.length); process.exit(fail ? 1 : 0);
