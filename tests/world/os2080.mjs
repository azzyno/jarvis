// JARVIS OMEGA 2080 – automatischer Test der REALITY ENGINE und aller Bereiche (GitHub Actions, offenes Internet).
// Echte Daten: Google Photorealistic 3D (nur auf azzyno.github.io) bzw. swisstopo 3D (überall), OpenStreetMap, Open-Meteo, ADS-B.
// Prüft Technik UND Bild: Fehler, Kacheln, echte Höhen, Leben im Bild, Kamerahöhe, Farb- und Detailreichtum, alle Module öffnen sich.
import { chromium, webkit, devices } from 'playwright';
import fs from 'node:fs';
const OUT = 'world-test'; fs.mkdirSync(OUT, { recursive: true });
const BASE = (process.env.BASE_URL || 'http://localhost:8080/2080.html').replace(/\/$/, '') ;
const URL0 = /\.html$/.test(BASE) ? BASE : BASE + '/';
const ONLY = (process.env.ONLY || '').split(',').map(x => x.trim()).filter(Boolean);
const SC = [
  // name, query, wartezeit, gerät, prüfungen
  ['w1-bern-tag', '?test=1&gfxlock=1&res=0.3&gfx=balanced&clean=1&hour=13&cam=7.4447,46.9472,520,25,-24', 120000, null, { tiles: 1, life: 1 }],
  ['w2-bern-nacht', '?test=1&gfxlock=1&res=0.3&gfx=balanced&clean=1&hour=21&min=30&cam=7.4447,46.9472,520,25,-24', 120000, null, { tiles: 1, life: 1 }],
  ['w3-fussgaenger', '?test=1&gfxlock=1&res=0.3&gfx=balanced&clean=1&hour=13&cam=7.4485,46.9480,140,250,-20&mode=walk', 120000, null, { tiles: 1, walk: 1 }],
  ['w4-verfolgung', '?test=1&gfxlock=1&res=0.3&gfx=balanced&clean=1&hour=15&cam=7.4447,46.9472,420,25,-28&mode=chase', 120000, null, { tiles: 1, life: 1 }],
  ['w5-regen', '?test=1&gfxlock=1&res=0.3&gfx=balanced&clean=1&hour=16&wx=rain&cam=7.4510,46.9470,380,330,-22', 140000, null, { tiles: 1 }],
  ['w6-schnee', '?test=1&gfxlock=1&res=0.3&gfx=balanced&clean=1&hour=11&wx=snow&cam=7.4510,46.9470,380,330,-22', 140000, null, { tiles: 1 }],
  ['w7-iphone-earth', '?test=1&gfxlock=1&res=0.3&gfx=balanced&hour=13&cam=7.4447,46.9472,520,25,-24', 120000, 'iPhone 15 Pro Max', { tiles: 1 }],
  ['w9-ohne-shader', '?test=1&gfxlock=1&res=0.3&gfx=balanced&clean=1&hour=13&noshader=1&nolife=1&gfx=balanced&cam=7.4447,46.9472,520,25,-24', 120000, null, { tiles: 1 }],
  ['w11-strasse-leben', '?test=1&gfxlock=1&res=0.25&gfx=eco&clean=1&hour=14&lifek=0.35&cam=7.4436,46.9478,70,95,-24', 240000, null, { tiles: 1, life: 1 }],
  ['w12-platz-leben', '?test=1&gfxlock=1&res=0.25&gfx=eco&clean=1&hour=15&lifek=0.35&cam=7.4398,46.9475,140,120,-30', 240000, null, { tiles: 1, life: 1 }],
  ['w10-balanced', '?test=1&gfxlock=1&res=0.3&gfx=balanced&clean=1&hour=13&nolife=1&gfx=balanced&cam=7.4447,46.9472,520,25,-24', 120000, null, { tiles: 1 }],
  ['w8-aare-wasser', '?test=1&gfxlock=1&res=0.3&gfx=balanced&clean=1&hour=14&cam=7.4588,46.9478,300,200,-26', 140000, null, { tiles: 1 }],
];
const ROOMS = [['intel', ['live:overview', '#liveCenter:not([hidden])'], ['hub:kurdistan', '#hub.on']], ['life', ['mc', '#mc.on'], ['vault', '#vault.on'], ['time', '#aeNav.open'], ['live:connect', '#liveCenter:not([hidden])']],
  ['ops', ['hub:onlyhair', '#hub.on'], ['mc', '#mc.on']], ['fin', ['hub:finanzen', '#hub.on'], ['live:markets', '#liveCenter:not([hidden])'], ['live:estate', '#liveCenter:not([hidden])'], ['classic', '#oxFrame:not([hidden])']],
  ['garage', ['hub:fahrzeuge', '#hub.on'], ['live:traffic', '#liveCenter:not([hidden])']]];
const engines = (process.env.ENGINES || 'chromium').split(',');
const report = { when: new Date().toISOString(), base: URL0, runs: {} };
const visStats = async (p, buf) => p.evaluate(async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const w = 192, h = 120, o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.drawImage(im, 0, 0, w, h); const a = x.getImageData(0, 0, w, h).data; let s = 0, q = 0, e = 0; const bins = new Set(), BC = new Map(), L = new Float32Array(w * h);
  for (let i = 0, j = 0; i < a.length; i += 4, j++) { const l = .3 * a[i] + .59 * a[i + 1] + .11 * a[i + 2]; L[j] = l; s += l; q += l * l; const bk = (a[i] >> 5) + '-' + (a[i + 1] >> 5) + '-' + (a[i + 2] >> 5); bins.add(bk); BC.set(bk, (BC.get(bk) || 0) + 1); }
  for (let y = 1; y < h; y++) for (let xx = 1; xx < w; xx++) { const j = y * w + xx; if (Math.abs(L[j] - L[j - 1]) + Math.abs(L[j] - L[j - w]) > 40) e++; }
  const n = w * h, m = s / n; return { mean: Math.round(m), contrast: Math.round(Math.sqrt(q / n - m * m)), colors: bins.size, dominant: Math.round(Math.max(...BC.values()) / (w * h) * 100), detail: +(e / n * 100).toFixed(1) }; }, buf.toString('base64'));
for (const eng of engines) {
  const type = eng === 'webkit' ? webkit : chromium;
  const b = await type.launch(eng === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
  for (const [name, q, wait, dev, chk] of SC) {
    if (ONLY.length && !ONLY.some(o => name.includes(o))) continue;
    if (eng === 'webkit' && !/w1|w7/.test(name)) continue;
    const ctx = await b.newContext(dev ? { ...devices[dev] } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push('PAGE ' + String(e).slice(0, 300)));
    p.on('console', m => { if (m.type() === 'error' && !/status of 40[34]|Failed to load resource|ERR_|AJAXError/.test(m.text())) errs.push('console: ' + m.text().slice(0, 240)); });
    const t0 = Date.now();
    try { await p.goto(URL0 + q, { waitUntil: 'domcontentloaded', timeout: 60000 }); } catch (e) { errs.push('goto: ' + e.message); }
    // warten bis Welt bereit und Kacheln geladen (oder Zeit um)
    const until = Date.now() + wait; let d = null;
    await p.waitForTimeout(15000);
    while (Date.now() < until) { d = await p.evaluate(() => window.RX ? RX.diag() : null).catch(() => null); if (d && d.ready && d.tilesLoaded && (!chk.life || (d.life && d.life.status === 'aktiv' && d.life.fahrzeuge > 5))) break; await p.waitForTimeout(3000); }
    await p.evaluate(() => { try { RX.viewer.resolutionScale = 1; } catch (e) {} }).catch(() => {}); await p.waitForTimeout(chk.walk ? 40000 : 40000);   // volle Auflösung für das Bild
    d = await p.evaluate(() => window.RX ? RX.diag() : null).catch(e => ({ evalError: e.message }));
    const file = `${OUT}/${eng}-${name}.png`; let buf = null; try { buf = await p.screenshot({ path: file, timeout: 120000 }); } catch (e) { errs.push('screenshot: ' + e.message.slice(0, 80)); }
    let vis = null; try { vis = buf ? await visStats(p, buf) : null; } catch (e) { vis = { err: e.message }; }
    const qc = []; const l = (d && d.life) || {}, onScreen = l.imBild ? Object.values(l.imBild).reduce((a, b) => a + b, 0) : 0;
    if (!d || !d.ready) qc.push('FAIL Welt nicht bereit');
    if (d && !d.source) qc.push('FAIL keine 3D-Quelle');
    if (chk.tiles && !(d && d.tiles && d.tiles.ok > 20)) qc.push('FAIL zu wenige 3D-Kacheln (' + (d && d.tiles && d.tiles.ok) + ')');
    if (d && Math.abs(d.lat - 46.948) > .03) qc.push('FAIL Kamera nicht in Bern');
    if (chk.life && !(l.fahrzeuge > 5)) qc.push('FAIL Leben nicht geladen (' + l.status + ')');
    if (chk.life && !(onScreen > 3)) qc.push('FAIL zu wenig Leben im Bild (' + onScreen + ')');
    if (chk.walk && !(d && d.heightAGL != null && d.heightAGL > .5 && d.heightAGL < 4.5)) qc.push('FAIL Fussgängerhöhe falsch (' + (d && d.heightAGL) + ' m über Gelände)');
    if (chk.life && /lifek/.test(q) && d && d.bild && Object.values(d.bild).reduce((a, b) => a + b, 0) < 2) qc.push('FAIL kaum Leben im Bild – Blick verdeckt oder falsch ausgerichtet');
    if (d && d.sight && d.sight.hit < d.sight.dist * .8 && d.sight.dist - d.sight.hit > 8) qc.push('FAIL Sichtlinie zum Ziel verdeckt (' + JSON.stringify(d.sight) + ')');
    if (vis && vis.dominant > 55) qc.push('FAIL Bild verdeckt – eine Farbe füllt ' + vis.dominant + ' % (Kamera in Gebäude oder Gelände?)');
    if (d && d.heightAGL != null && d.heightAGL < .3 && !chk.walk) qc.push('FAIL Kamera unter dem Gelände (' + d.heightAGL + ' m)');
    if (vis && vis.colors < 30) qc.push('FAIL Bild zu eintönig (' + vis.colors + ')');
    if (vis && vis.detail < 3 && !/regen|schnee/.test(name)) qc.push('FAIL zu wenig Bilddetail (' + vis.detail + '%)');
    if (errs.some(e => e.startsWith('PAGE'))) qc.push('FAIL Seitenfehler');
    if (d && d.errors && d.errors.length) qc.push('WARN ' + d.errors.length + ' Meldungen in der Engine');
    report.runs[eng + '/' + name] = { ms: Date.now() - t0, diag: d, visual: vis, qc, errors: errs.slice(0, 12) };
    console.log(eng, name, qc.join(' | ') || 'OK', JSON.stringify({ src: d && d.source, tiles: d && d.tiles, agl: d && d.heightAGL, fps: d && d.fps, life: l.status, fz: l.fahrzeuge, ps: l.menschen, bild: l.imBild, amp: l.ampelnEcht, lat: l.laternenEcht, err: d && d.errors }), JSON.stringify(vis));
    await ctx.close().catch(() => {});
    fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
  }
  // Alle Bereiche: öffnen sich die bisherigen Module wirklich?
  if (eng === 'chromium' && (!ONLY.length || ONLY.includes('rooms'))) {
    const ctx = await b.newContext({ ...devices['iPhone 15 Pro Max'] }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push('PAGE ' + String(e).slice(0, 300)));
    await p.goto(URL0 + '?hour=13&nolife=1', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(8000);
    for (const [w, ...acts] of ROOMS) {
      await p.evaluate(w => RXUI.openWorld(w), w); await p.waitForTimeout(2500);
      await p.screenshot({ path: `${OUT}/rooms-${w}.png` });
      const res = [];
      for (const [act, sel] of acts) {
        const ok = await p.evaluate(async ([act, sel]) => { const b = document.querySelector(`#oxRb [data-act="${act}"]`); if (!b) return 'Knopf fehlt'; b.click(); await new Promise(r => setTimeout(r, 1500)); const el = document.querySelector(sel); return el ? 'OK' : 'öffnet nicht'; }, [act, sel]);
        res.push(act + ': ' + ok);
        await p.evaluate(() => { document.querySelectorAll('#hub.on,#vault.on,#mc.on').forEach(e => e.classList.remove('on')); document.body.classList.remove('inmc'); const lc = document.querySelector('#liveCenter'); if (lc) lc.hidden = true; const f = document.querySelector('#oxFrame'); if (f) { f.hidden = true; document.body.classList.remove('ox-frame'); } window.AENAV && AENAV.close(); });
      }
      const qc = res.filter(r => !r.endsWith('OK')).map(r => 'FAIL ' + r);
      report.runs['rooms/' + w] = { qc, res, errors: errs.slice(0, 8) }; console.log('rooms', w, res.join(' · '));
    }
    if (errs.length) report.runs['rooms/errors'] = { qc: ['FAIL Seitenfehler in Bereichen'], errors: errs };
    await ctx.close();
  }
  await b.close();
}
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
const fails = Object.entries(report.runs).filter(([, r]) => r.qc.some(x => x.startsWith('FAIL')));
console.log('\nERGEBNIS:', fails.length ? fails.length + ' Szenen mit FAIL' : 'alle bestanden');
