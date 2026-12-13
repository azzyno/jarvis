// UNIVERSUM-Test gegen die veröffentlichte Testversion: echte Quellen, Vision mit Testbild, Lebende Welt, 360, Zeitmaschine, Netz.
import { chromium, webkit, devices } from 'playwright'; import fs from 'node:fs';
const OUT = 'world-test/universe'; fs.mkdirSync(OUT, { recursive: true });
const BASE = (process.env.BASE_URL || 'https://azzyno.github.io/jarvis/2080/').replace(/\/?$/, '/');
const R = []; const check = (n, ok, d) => { R.push({ n, ok: !!ok, d }); console.log(ok ? 'OK  ' : 'FAIL', n, '·', JSON.stringify(d).slice(0, 300)); };
for (const [eng, dev] of [['webkit', 'iPhone 15 Pro Max'], ['chromium', null]]) {
  const b = await (eng === 'webkit' ? webkit : chromium).launch(eng === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } : {});
  const ctx = await b.newContext({ ...(dev ? devices[dev] : { viewport: { width: 1440, height: 900 } }), locale: 'de-CH', timezoneId: 'Europe/Zurich' });
  await ctx.addInitScript(() => { try { localStorage.setItem('ox_profile', JSON.stringify({ consent: true, interessen: 'Autos, Kurdistan, Musik', arbeitsbeginn: '08:30', puffer: 10, plan: { 1: 'Thun', 2: 'Köniz', 4: 'Shoppyland' } })); localStorage.setItem('ae_places', JSON.stringify({ home: { name: 'Bern', lat: 46.948, lon: 7.4474 } })); localStorage.setItem('vi_ok', 'true'); } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 240)));
  await p.goto(BASE + '?no3d=1&test=1&world=uni', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(8000);
  const tag = eng + (dev ? '-iphone' : '-desktop');
  check(`${tag}: Universum-Kacheln`, await p.locator('.uv-tile').count() === 13, await p.locator('.uv-tile').count()); await p.screenshot({ path: `${OUT}/${tag}-hub.png` });
  // 360
  await p.evaluate(() => UNIVERSE.open('u360')); await p.waitForTimeout(9000); await p.screenshot({ path: `${OUT}/${tag}-360.png` });
  const s360 = await p.evaluate(() => [...document.querySelectorAll('.u360-l p')].map(x => x.textContent)); check(`${tag}: 360 Zusammenhänge`, await p.locator('.u360-sects section').count() === 6, s360);
  await p.evaluate(() => UNIVERSE.close()); await p.waitForTimeout(700);
  // Zeitmaschine
  await p.evaluate(() => UNIVERSE.open('zeit')); await p.waitForTimeout(8000); await p.screenshot({ path: `${OUT}/${tag}-zeit.png` });
  const tm = await p.evaluate(() => [...document.querySelectorAll('.tm-e')].map(x => x.querySelector('b').textContent + ' [' + x.querySelector('em').textContent + ']'));
  check(`${tag}: Zeitmaschine mit Wetter, Arbeit, Himmel`, tm.some(t => /°/.test(t)) && tm.some(t => /Arbeit in/.test(t)) && tm.some(t => /mond|Tageslänge|wende/i.test(t)), tm.slice(0, 14));
  await p.evaluate(() => UNIVERSE.close()); await p.waitForTimeout(700);
  // Lebende Welt
  await p.evaluate(() => UNIVERSE.open('welt')); await p.waitForTimeout(22000); await p.screenshot({ path: `${OUT}/${tag}-welt.png` });
  const lw = await p.evaluate(() => [...document.querySelectorAll('.lw-layers button')].map(x => x.innerText.replace(/\s+/g, ' ')));
  check(`${tag}: Lebende Welt Ebenen`, lw.filter(t => /LIVE/.test(t)).length >= 4, lw);
  await p.evaluate(() => UNIVERSE.close()); await p.waitForTimeout(700);
  // Netz
  await p.evaluate(() => UNIVERSE.open('netz')); await p.waitForTimeout(6000); await p.screenshot({ path: `${OUT}/${tag}-netz.png` });
  check(`${tag}: Neuronales Netz`, /Knoten/.test(await p.locator('.nn-info b').innerText().catch(() => '')), await p.locator('.nn-info b').innerText().catch(() => ''));
  await p.evaluate(() => UNIVERSE.close()); await p.waitForTimeout(700);
  // Lagebild (Observer, Predictor, Discovery) und Replay
  await p.evaluate(() => UNIVERSE.open('mind')); await p.waitForTimeout(16000); await p.screenshot({ path: `${OUT}/${tag}-mind.png` });
  const md = await p.evaluate(() => ({ top: MIND.state && MIND.state.top.map(x => x.k + ': ' + x.t), pred: MIND.state && MIND.state.pred.map(x => x.title + ' [' + x.basis + ']'), disc: MIND.state && MIND.state.disc.map(x => x.title + ' (' + x.quelle + ')'), src: MIND.state && MIND.state.src }));
  check(`${tag}: Lagebild mit Vorhersagen, Entdeckungen und Quellen`, md.src && md.src.wx === 'ok' && md.disc && md.disc.length >= 1 && md.pred && md.pred.length >= 1, md);
  await p.evaluate(() => UNIVERSE.close()); await p.waitForTimeout(700);
  await p.evaluate(() => UNIVERSE.open('replay')); await p.waitForTimeout(5000); await p.screenshot({ path: `${OUT}/${tag}-replay.png` });
  check(`${tag}: Replay mit Tagen und Entwicklung`, await p.locator('.rp-chart > div').count() === 8, await p.locator('.rp-days button').count());
  await p.evaluate(() => UNIVERSE.close()); await p.waitForTimeout(700);
  const cap = await p.locator('#mindCap span').innerText().catch(() => ''); check(`${tag}: Gedankenkapsel spricht`, cap && cap !== 'JARVIS denkt …', cap);
  // Vision: Testbild mit Zahl, Frage über die echte KI
  if (eng === 'chromium') {
    const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 800; c.height = 500; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 500); g.fillStyle = '#c00'; g.beginPath(); g.arc(200, 250, 120, 0, 7); g.fill(); g.fillStyle = '#000'; g.font = 'bold 150px Arial'; g.fillText('42', 420, 310); return c.toDataURL('image/png').split(',')[1]; });
    await p.evaluate(() => UNIVERSE.open('vision')); await p.waitForTimeout(3000);
    await p.setInputFiles('.vi-file input', { name: 'test.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await p.waitForSelector('.vi-ans:not([hidden]) p', { timeout: 60000 }).catch(() => {});
    const ans = await p.locator('.vi-ans p').innerText().catch(() => ''); await p.screenshot({ path: `${OUT}/${tag}-vision.png` });
    check(`${tag}: Vision erkennt Zahl und Form im Testbild`, /42|zweiundvierzig/i.test(ans) && /(rot|kreis)/i.test(ans), ans);
    await p.evaluate(() => UNIVERSE.close());
  }
  check(`${tag}: keine Seitenfehler`, !errs.length, errs);
  await b.close();
}
fs.writeFileSync(OUT + '/report.json', JSON.stringify(R, null, 2)); const f = R.filter(x => !x.ok).length; console.log('UNIVERSUM:', R.length - f, 'von', R.length); process.exit(f ? 1 : 0);
