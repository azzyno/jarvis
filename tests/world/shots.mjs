// JARVIS 2080 – automatischer Welt-Test mit ECHTEN Geodaten (GitHub Actions, offenes Internet).
// Screenshots + Diagnose + visuelle Qualitätskontrolle (Gebäude, Fahrzeuge, Menschen, Vegetation, Farbe/Leben).
import { chromium, webkit, devices } from 'playwright';
import fs from 'node:fs';
const OUT = 'world-test'; fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.MAP_URL || 'http://localhost:8080/2080-test.html';
const SC = [
  ['1-space', `?test=1&hour=13&cam=7.4474,46.948,1.4,0,0`, 15000, null],
  ['2-anflug-schweiz', `?test=1&hour=13&cam=7.6,46.75,8.2,50,-15`, 22000, null],
  ['3-stadt-bern-tag', `?test=1&hour=13&cam=7.4474,46.9475,15.8,60,-20`, 40000, null],
  ['3-stadt-bern-nacht', `?test=1&hour=22&cam=7.4474,46.9475,15.8,60,-20`, 40000, null],
  ['4-strasse-tag', `?test=1&hour=13&cam=7.4447,46.9478,17.6,72,40`, 40000, null],
  ['4-strasse-nacht', `?test=1&hour=22&cam=7.4447,46.9478,17.6,72,40`, 40000, null],
  ['5-analyse', `?test=1&hour=13&holo=1&cam=7.4474,46.9475,15.8,60,-20`, 30000, null],
  ['6-iphone-ui', `?hour=13&cam=7.4474,46.9475,16.2,62,-20`, 35000, 'iPhone 15 Pro Max'],
  ['7-start-anflug', `?test=1&hour=13`, 22000, null],
  ['8-nah-bahnhof', `?test=1&hour=13&cam=7.4392,46.9476,18.8,70,20`, 40000, null],
];
const engines = (process.env.ENGINES || 'chromium').split(',');
const report = { when: new Date().toISOString(), runs: {} };
for (const eng of engines) {
  const type = eng === 'webkit' ? webkit : chromium;
  const b = await type.launch(eng === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
  for (const [name, q, wait, dev] of SC) {
    if (eng === 'webkit' && !/3-stadt-bern-tag|6-iphone|8-nah/.test(name)) continue;
    const ctx = await b.newContext(dev ? { ...devices[dev] } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('requestfailed', r => { if (!/localhost|github\.io\/jarvis/.test(r.url())) errs.push('netz: ' + r.url().slice(0, 90) + ' ' + (r.failure() || {}).errorText); });
    p.on('pageerror', e => errs.push(String(e).slice(0, 300)));
    p.on('console', m => { if (m.type() === 'error' && !/status of 404/.test(m.text())) errs.push('console: ' + m.text().slice(0, 300)); });
    const t0 = Date.now();
    try { await p.goto(BASE + q, { waitUntil: 'domcontentloaded', timeout: 60000 }); } catch (e) { errs.push('goto: ' + e.message); }
    await p.waitForTimeout(Math.min(wait, 12000));
    // auf geladene Kacheln warten (max. Restzeit)
    const until = Date.now() + Math.max(0, wait - 12000);
    while (Date.now() < until) { const ok = await p.evaluate(() => { try { return GEN.map.loaded() && GEN.map.areTilesLoaded(); } catch (e) { return false; } }).catch(() => false); if (ok) break; await p.waitForTimeout(1500); }
    await p.waitForTimeout(2500);
    let d = null; try { d = await p.evaluate(() => window.GEN && GEN.diag ? GEN.diag() : null); } catch (e) { d = { evalError: e.message }; }
    const file = `${OUT}/${eng}-${name}.png`; const buf = await p.screenshot({ path: file });
    // Visuelle Qualität aus dem echten Screenshot (WebGL-Canvas ist ohne preserveDrawingBuffer nicht auslesbar)
    let vis = null; try { vis = await p.evaluate(async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const w = 192, h = 120, o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.drawImage(im, 0, 0, w, h); const a = x.getImageData(0, 0, w, h).data; let sum = 0, sq = 0, edges = 0, roof = 0; const bins = new Set(); const L = new Float32Array(w * h); for (let i = 0, j = 0; i < a.length; i += 4, j++) { const l = .3 * a[i] + .59 * a[i + 1] + .11 * a[i + 2]; L[j] = l; sum += l; sq += l * l; if (a[i] > a[i + 1] + 25 && a[i] > a[i + 2] + 45) roof++; bins.add((a[i] >> 5) + '-' + (a[i + 1] >> 5) + '-' + (a[i + 2] >> 5)); } for (let y = 1; y < h; y++) for (let xx = 1; xx < w; xx++) { const j = y * w + xx; if (Math.abs(L[j] - L[j - 1]) + Math.abs(L[j] - L[j - w]) > 40) edges++; } const n = w * h, m = sum / n; return { mean: Math.round(m), contrast: Math.round(Math.sqrt(sq / n - m * m)), colors: bins.size, detail: +(edges / n * 100).toFixed(1), roofPct: +(roof / n * 100).toFixed(1) }; }, buf.toString('base64')); } catch (e) { vis = { err: e.message }; }
    const qc = [];
    if (d && /3-stadt|4-strasse|6-iphone|8-nah/.test(name)) {
      if (!(d.footprints > 50)) qc.push('FAIL zu wenige Gebäudegrundrisse');
      if (!(d.buildingsRendered > (dev ? 4 : 20))) qc.push('FAIL zu wenige 3D-Gebäude im Bild (' + d.buildingsRendered + ')');
      if (!(d.vehiclesOnScreen > 5)) qc.push('FAIL zu wenige Fahrzeuge im Bild (' + d.vehiclesOnScreen + ')');
      if (!(d.pedsOnScreen > 3)) qc.push('FAIL zu wenige Menschen im Bild (' + d.pedsOnScreen + ')');
      if (!(d.vehicles > 20)) qc.push('FAIL zu wenige Fahrzeuge');
      if (!(d.peds > 10)) qc.push('FAIL keine Menschen');
      if (!(d.objects3d > 100)) qc.push('FAIL zu wenige 3D-Objekte');
      if (Math.abs(d.lat - 46.95) > .05 || Math.abs(d.lon - 7.45) > .05) qc.push('FAIL Kamera nicht in Bern');
      if (d.pitch < 45) qc.push('FAIL Kamera zu flach');
    }
    if (vis && vis.colors < 25) qc.push('FAIL Bild zu eintönig (' + vis.colors + ' Farbgruppen)');
    if (vis && vis.contrast < 12) qc.push('FAIL zu wenig Kontrast');
    if (vis && /tag|8-nah|6-iphone/.test(name) && !(vis.roofPct > 4)) qc.push('FAIL kaum Dächer/Gebäude im Bild (' + vis.roofPct + '%)');
    if (vis && /3-stadt|4-strasse|8-nah/.test(name) && vis.detail < 4) qc.push('FAIL zu wenig Bilddetail (' + vis.detail + '%)');
    if (errs.length) qc.push('WARN ' + errs.length + ' Fehlermeldungen');
    report.runs[eng + '/' + name] = { ms: Date.now() - t0, diag: d, visual: vis, qc, errors: errs.slice(0, 10) };
    console.log(eng, name, qc.join(' | ') || 'OK', JSON.stringify(d || {}).slice(0, 600), JSON.stringify(vis));
    await ctx.close();
  }
  await b.close();
}
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
