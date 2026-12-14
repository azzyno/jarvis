// TRANSCENDENCE-Test gegen die veröffentlichte Testversion: echte Quellen, echte KI.
// Zero Repetition, Human Interface (Kontext, Vorlieben), Befehlsprotokoll, Simulationslabor, Weltentdecker, Cinema, Holospace.
import { chromium, webkit, devices } from 'playwright'; import fs from 'node:fs';
const OUT = 'world-test/transcend'; fs.mkdirSync(OUT, { recursive: true });
const BASE = (process.env.BASE_URL || 'https://azzyno.github.io/jarvis/2080/').replace(/\/?$/, '/');
const R = []; const check = (n, ok, d) => { R.push({ n, ok: !!ok, d }); console.log(ok ? 'OK  ' : 'FAIL', n, '·', JSON.stringify(d).slice(0, 400)); };
const until = async (p, fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(fn).catch(() => false)) return true; await p.waitForTimeout(1000); } return false; };
for (const [eng, dev] of [['webkit', 'iPhone 15 Pro Max'], ['chromium', null]]) {
  const b = await (eng === 'webkit' ? webkit : chromium).launch(eng === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
  const ctx = await b.newContext({ ...(dev ? devices[dev] : { viewport: { width: 1440, height: 900 } }), locale: 'de-CH', timezoneId: 'Europe/Zurich' });
  await ctx.addInitScript(() => { try { if (!localStorage.getItem('ox_profile')) { localStorage.setItem('ox_profile', JSON.stringify({ consent: true, interessen: 'Autos, Kurdistan, Musik', arbeitsbeginn: '08:30', puffer: 10, plan: { 1: 'Thun', 2: 'Köniz', 4: 'Shoppyland' } })); localStorage.setItem('ae_places', JSON.stringify({ home: { name: 'Bern', lat: 46.948, lon: 7.4474 } })); } } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 240)));
  const tag = eng + (dev ? '-iphone' : '-desktop');
  await p.goto(BASE + '?no3d=1&test=1&world=intel', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(6000);
  await until(p, () => window.MIND && MIND.state && MIND.state.top.length, 40000);
  // ZERO REPETITION
  const zr = await p.evaluate(() => { const S = MIND.state; const before = MIND.streamHtml(); S.top.forEach(x => OMNI.KNOW.mark(x.key || x.t, x.t, 'bestätigt')); const after = MIND.streamHtml(); return { n: S.top.length, newBadge: /NEU|GEÄNDERT/.test(before), hidden: /bekannte?r? Punkt/.test(after), speech: MIND.speech() }; });
  check(`${tag}: Zero Repetition – Bekanntes tritt zurück`, zr.n && zr.hidden && /Nichts Neues|bekannt/.test(zr.speech), zr);
  // HUMAN INTERFACE
  await p.evaluate(() => window.AE_LOCAL('Ich mag kurze Antworten ohne Floskeln'));
  const ctxTxt = await p.evaluate(() => window.JV_CONTEXT());
  check(`${tag}: Kontext mit Persönlichkeit, Vorlieben, Bekanntem`, /Persönlichkeit/.test(ctxTxt) && /kurze Antworten/.test(ctxTxt) && /bereits bekannt/.test(ctxTxt), ctxTxt.slice(0, 900));
  // MORGENBRIEFING + FAHRASSISTENT (echte Daten)
  const day = await p.evaluate(async () => { const plan = OXI.profile.plan; const t = new Date(Date.now() + 864e5); plan[String(new Date().getDay())] = 'Thun'; plan[String(t.getDay())] = 'Köniz'; return { heute: JSON.parse(await OMNI.dayTool({ tag: 'heute' })), morgen: JSON.parse(await OMNI.dayTool({ tag: 'morgen' })), brief: await DRIVE.briefing(), fahrt: await window.AE_LOCAL('Ich fahre nach Thun'), oev: await DRIVE.route('Thun').then(r => r.oev.length + ' ÖV-Verbindungen, erste ' + JSON.stringify(r.oev[0] || null).slice(0, 160)).catch(e => e.message) }; });
  check(`${tag}: Tag mit Wetterverlauf, Fahrzeit und Abfahrt`, Array.isArray(day.morgen.wetter) && day.morgen.wetter.length === 4 && day.morgen.abfahrt && day.morgen.fahrzeit_min > 5, day.morgen);
  check(`${tag}: Morgenbriefing nennt Tagesverlauf und Abfahrt`, /Dein Tag:/.test(day.brief) && /(Fahr um \d{2}:\d{2} los|bereits unterwegs)/.test(day.brief), day.brief);
  check(`${tag}: Fahrassistent empfiehlt (Auto, Zug, Wetter)`, /Thun.*: \d+ Minuten/.test(day.fahrt) && (/Zug/.test(day.fahrt) || new Date().getHours() < 5), day.fahrt + ' · ' + day.oev);
  // BEFEHLSPROTOKOLL (echte KI + echte Daten)
  await p.evaluate(() => UNIVERSE.open('proto')); await p.waitForTimeout(1500);
  await p.fill('.cp-form input', 'Vergleiche das Wetter morgen in Thun und Köniz und sag mir, wie lange ich von Bern nach Thun fahre');
  await p.click('.cp-form .ox-btn'); await until(p, () => /fertig/.test(JSON.stringify((JSON.parse(localStorage.getItem('proto_runs') || '[]')[0] || {}).status)) , 120000);
  const run = await p.evaluate(() => JSON.parse(localStorage.getItem('proto_runs'))[0]); await p.screenshot({ path: `${OUT}/${tag}-proto.png`, fullPage: false });
  check(`${tag}: Befehlsprotokoll zerlegt und führt aus`, run.status === 'fertig' && run.steps.filter(s => s.st === 'ok').length >= 3 && run.steps.some(s => s.tool === 'route' && s.st === 'ok') && run.antwort && run.antwort.length > 40, { steps: run.steps.map(s => s.tool + ':' + s.st + ' ' + JSON.stringify(s.res).slice(0, 120)), antwort: run.antwort });
  await p.evaluate(() => UNIVERSE.close()); await p.waitForTimeout(700);
  // SIMULATIONSLABOR – Umzug mit echten Fahrzeiten
  await p.evaluate(() => UNIVERSE.open('sim')); await p.waitForTimeout(1200); await p.click('[data-sl=umzug]');
  await p.fill('input[name=neu]', 'Münsingen'); await p.fill('input[name=mieteAlt]', '1900'); await p.fill('input[name=mieteNeu]', '1750'); await p.fill('input[name=preis]', '1.85');
  await p.click('.sl-form .ox-btn'); await until(p, () => document.querySelector('.sl-out, .sl-res .md-warn'), 60000);
  const sim = await p.evaluate(() => ({ out: (document.querySelector('.sl-out') || document.querySelector('.sl-res')).innerText, rows: document.querySelectorAll('.sl-tab tr').length })); await p.screenshot({ path: `${OUT}/${tag}-sim.png` });
  check(`${tag}: Simulationslabor Umzug (OSRM, Formel, PROGNOSE)`, sim.rows === 4 && /PROGNOSE/.test(sim.out) && /Formel/.test(sim.out), sim);
  await p.evaluate(() => UNIVERSE.close()); await p.waitForTimeout(700);
  // WELTENTDECKER
  await p.evaluate(() => UNIVERSE.open('explore')); await p.waitForTimeout(1200); await p.fill('.ex-form input', 'Zytglogge Bern'); await p.click('.ex-form .ox-btn');
  await until(p, () => document.querySelector('.ex-card, .ex-out .md-warn'), 40000); await p.waitForTimeout(1500);
  const ex = await p.evaluate(() => ({ h: document.querySelector('.ex-card h3') && document.querySelector('.ex-card h3').textContent, text: (document.querySelector('.ex-card p:not(.md-src)') || {}).textContent, near: document.querySelectorAll('.ex-near button').length, live: /LIVE/.test((document.querySelector('.ex-card .sl-kpi') || {}).innerText || ''), news: document.querySelectorAll('.ex-news li').length }));
  await p.screenshot({ path: `${OUT}/${tag}-explore.png` });
  ex.wikiProbe = await p.evaluate(() => fetch('https://de.wikipedia.org/api/rest_v1/page/summary/Zytglogge').then(r => r.status + ' ' + r.statusText).catch(e => 'Fehler ' + e.message));
  check(`${tag}: Weltentdecker (Wikipedia, Nähe, Wetter, Nachrichten)`, ex.h && ex.text && ex.text.length > 80 && ex.near >= 3 && ex.live, ex);
  if (eng === 'chromium') { await p.click('[data-exsay]'); await until(p, () => { const t = document.querySelector('.ex-narr').textContent; return t && !/denkt/.test(t); }, 60000); const n = await p.locator('.ex-narr').innerText(); check(`${tag}: JARVIS erzählt aus Fakten`, n.length > 80 && !/fehlgeschlagen/.test(n), n); }
  await p.evaluate(() => UNIVERSE.close()); await p.waitForTimeout(700);
  // CINEMA
  const cin = await p.evaluate(async () => { const k = await EXPLORE.todaysSeq(); return { k, n: EXPLORE.SEQ[k] && EXPLORE.SEQ[k].n }; }); check(`${tag}: Tagessequenz gewählt`, !!cin.n, cin);
  // HOLOSPACE
  await p.evaluate(() => RXUI.openWorld('fin')); await until(p, () => /Märkte|nicht erreichbar/.test((document.querySelector('[data-holo=fin] .hs-info span') || {}).textContent || ''), 30000); await p.waitForTimeout(1500);
  const hf = await p.locator('[data-holo=fin] .hs-info span').innerText(); await p.screenshot({ path: `${OUT}/${tag}-holo-fin.png` });
  check(`${tag}: Holospace Finanzen mit echten Kursen`, /Märkte/.test(hf) && /VERZÖGERT/.test(hf), hf);
  await p.evaluate(() => RXUI.openWorld('ops')); await p.evaluate(() => { const b = document.querySelector('[data-hs=onlyhair]'); b && b.click(); });
  await until(p, () => /Filialen|nicht erreichbar/.test((document.querySelector('[data-holo=onlyhair] .hs-info span') || {}).textContent || ''), 30000); await p.waitForTimeout(1500);
  const ho = await p.locator('[data-holo=onlyhair] .hs-info span').innerText(); await p.screenshot({ path: `${OUT}/${tag}-holo-onlyhair.png` });
  check(`${tag}: Holospace Onlyhair mit 4 Filialen`, /4 Filialen/.test(ho), ho);
  const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); check(`${tag}: kein seitlicher Überlauf`, !ov, ov);
  check(`${tag}: keine Seitenfehler`, !errs.length, errs);
  await b.close();
}
fs.writeFileSync(OUT + '/report.json', JSON.stringify(R, null, 2)); const f = R.filter(x => !x.ok).length; console.log('TRANSCENDENCE:', R.length - f, 'von', R.length); process.exit(f ? 1 : 0);
