// JARVIS 2080 – automatischer Welt-Test mit ECHTEN Geodaten (GitHub Actions, offenes Internet).
// Screenshots + Diagnose + visuelle Qualitätskontrolle (Gebäude, Fahrzeuge, Menschen, Vegetation, Farbe/Leben).
import { chromium, webkit, devices } from 'playwright';
import fs from 'node:fs';
const OUT = 'world-test'; fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://localhost:8080/2080.html';
const SC = [
  ['1-space', `?test=1&cam=7.4474,46.948,1.4,0,0`, 15000, null],
  ['2-anflug-schweiz', `?test=1&cam=7.6,46.75,8.2,50,-15`, 22000, null],
  ['3-stadt-bern', `?test=1&cam=7.4474,46.9475,15.8,60,-20`, 40000, null],
  ['4-strasse', `?test=1&cam=7.4447,46.9478,17.6,72,40`, 40000, null],
  ['5-analyse', `?test=1&holo=1&cam=7.4474,46.9475,15.8,60,-20`, 30000, null],
  ['6-iphone-ui', `?cam=7.4474,46.9475,16.2,62,-20`, 35000, 'iPhone 15 Pro Max'],
  ['7-start-anflug', `?test=1`, 20000, null],
];
const engines = (process.env.ENGINES || 'chromium').split(',');
const report = { when: new Date().toISOString(), runs: {} };
for (const eng of engines) {
  const type = eng === 'webkit' ? webkit : chromium;
  const b = await type.launch(eng === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
  for (const [name, q, wait, dev] of SC) {
    if (eng === 'webkit' && !/3-stadt|6-iphone/.test(name)) continue;
    const ctx = await b.newContext(dev ? { ...devices[dev] } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 300)));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
    const t0 = Date.now();
    try { await p.goto(BASE + q, { waitUntil: 'domcontentloaded', timeout: 60000 }); } catch (e) { errs.push('goto: ' + e.message); }
    await p.waitForTimeout(wait);
    let d = null; try { d = await p.evaluate(() => window.GEN && GEN.diag ? GEN.diag() : null); } catch (e) { d = { evalError: e.message }; }
    // Visuelle Qualität: Bildstatistik (Farbvielfalt, Kontrast, Anteil „leerer“ Flächen)
    let vis = null; try { vis = await p.evaluate(() => { const c = document.querySelector('#gWorld canvas'); if (!c) return null; const w = 160, h = 100, o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.drawImage(c, 0, 0, w, h); const a = x.getImageData(0, 0, w, h).data; let sum = 0, sq = 0, flat = 0; const bins = new Set(); for (let i = 0; i < a.length; i += 4) { const l = .3 * a[i] + .59 * a[i + 1] + .11 * a[i + 2]; sum += l; sq += l * l; bins.add((a[i] >> 5) + '-' + (a[i + 1] >> 5) + '-' + (a[i + 2] >> 5)); } const n = a.length / 4, m = sum / n; return { mean: Math.round(m), contrast: Math.round(Math.sqrt(sq / n - m * m)), colors: bins.size }; }); } catch (e) { vis = { err: e.message }; }
    const file = `${OUT}/${eng}-${name}.png`; await p.screenshot({ path: file });
    const qc = [];
    if (d && /3-stadt|4-strasse|6-iphone/.test(name)) {
      if (!(d.footprints > 50)) qc.push('FAIL zu wenige Gebäudegrundrisse');
      if (!(d.buildingsRendered > 30)) qc.push('FAIL keine sichtbaren 3D-Gebäude');
      if (!(d.vehicles > 20)) qc.push('FAIL zu wenige Fahrzeuge');
      if (!(d.peds > 10)) qc.push('FAIL keine Menschen');
      if (!(d.objects3d > 100)) qc.push('FAIL zu wenige 3D-Objekte');
      if (Math.abs(d.lat - 46.95) > .05 || Math.abs(d.lon - 7.45) > .05) qc.push('FAIL Kamera nicht in Bern');
      if (d.pitch < 45) qc.push('FAIL Kamera zu flach');
    }
    if (vis && vis.colors < 25) qc.push('FAIL Bild zu eintönig (' + vis.colors + ' Farbgruppen)');
    if (vis && vis.contrast < 12) qc.push('FAIL zu wenig Kontrast');
    if (errs.length) qc.push('WARN ' + errs.length + ' Fehlermeldungen');
    report.runs[eng + '/' + name] = { ms: Date.now() - t0, diag: d, visual: vis, qc, errors: errs.slice(0, 10) };
    console.log(eng, name, qc.join(' | ') || 'OK', JSON.stringify(d || {}).slice(0, 600), JSON.stringify(vis));
    await ctx.close();
  }
  await b.close();
}
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
