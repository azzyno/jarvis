// DAUERTEST iPhone: echte 3D-Erde (veröffentlichte Testversion), mind. 30 Minuten,
// wiederholte Anflüge aus dem All, Kamerafahrten und Wechsel Erde ↔ Garage ↔ andere Bereiche.
// Misst Kachelspeicher, Fehler, Grafikkontexte und ob die Seite abstürzt. Eine Seitenladung = ein Google-3D-Abruf.
import { webkit, chromium, devices } from 'playwright'; import fs from 'node:fs';
const OUT = 'world-test/endurance'; fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE_URL || 'http://localhost:8080/2080.html';
const MIN = +(process.env.MINUTES || 30), ENG = process.env.ENGINE || 'webkit';
const b = await (ENG === 'webkit' ? webkit : chromium).launch(ENG === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
const ctx = await b.newContext({ ...devices['iPhone 15 Pro Max'] }); const p = await ctx.newPage();
const errs = [], R = { engine: ENG, minutes: MIN, samples: [], cycles: 0, crashed: false };
p.on('pageerror', e => errs.push(String(e).slice(0, 300)));
p.on('crash', () => { R.crashed = true; console.log('ABSTURZ der Seite'); });
await p.goto(BASE + '?endurance=1', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.RX && (RX.S.ready || document.querySelector('.ox-fail')), null, { timeout: 120000 }).catch(() => {});
const boot = await p.evaluate(() => RX.diag()); console.log('Start', JSON.stringify(boot).slice(0, 500));
const SPOTS = [[7.4466, 46.9466, 780, 24, -27], [7.6280, 46.7580, 900, 200, -25], [7.4190, 46.9200, 800, 80, -28], [7.5570, 46.9900, 900, 300, -26], [7.5600, 46.8700, 850, 120, -24], [7.4390, 46.9480, 160, 70, -12]];
const WORLDS = ['garage', 'intel', 'life', 'uni', 'fin', 'garage'];
const t0 = Date.now(); let i = 0, shot = 0;
const sample = async tag => { const d = await p.evaluate(() => ({ d: RX.diag(), canvases: document.querySelectorAll('canvas:not(.uv-tile)').length, world: document.body.dataset.world, fail: !!document.querySelector('#rxWorld .ox-fail') })).catch(e => ({ err: String(e) }));
  const s = { t: Math.round((Date.now() - t0) / 1000), tag, mem: d.d && d.d.mem, fps: d.d && d.d.fps, canvases: d.canvases, world: d.world, fail: d.fail, lost: d.d && d.d.lost, errors: d.d && d.d.errors.length };
  R.samples.push(s); return s; };
while (Date.now() - t0 < MIN * 60e3 && !R.crashed) {
  i++; R.cycles = i;
  // 1) Anflug aus dem All wie beim Start
  await p.evaluate(() => { RXUI.openWorld('earth'); RX.look(7.45, 46.95, 1.4e7, 0, -90, 0); setTimeout(() => RX.look(7.45, 46.95, 60000, 0, -70, 4.5), 900); setTimeout(() => RX.look(7.4466, 46.9466, 780, 24, -27, 5), 5600); }).catch(() => {});
  await p.waitForTimeout(14000); await sample('anflug');
  // 2) Kamerafahrten zu mehreren Orten
  for (const s of SPOTS.slice(0, 3 + (i % 3))) { await p.evaluate(s => RX.look(s[0], s[1], s[2], s[3], s[4], 3), s).catch(() => {}); await p.waitForTimeout(5000); }
  await sample('fahrten');
  // 3) Bereiche wechseln (Erde wird pausiert und gibt Speicher frei), dann zurück
  const w = WORLDS[i % WORLDS.length]; await p.evaluate(w => RXUI.openWorld(w), w).catch(() => {}); await p.waitForTimeout(w === 'garage' ? 9000 : 4000);
  const inRoom = await sample('raum-' + w);
  await p.evaluate(() => RXUI.openWorld('earth')).catch(() => {}); await p.waitForTimeout(5000); await sample('zurueck');
  if (Date.now() - t0 > shot * 5 * 60e3) { await p.screenshot({ path: `${OUT}/min${String(shot * 5).padStart(2, '0')}.png` }).catch(() => {}); shot++; }
  console.log(`Runde ${i} · ${Math.round((Date.now() - t0) / 60e3)} min · Speicher ${inRoom.mem && inRoom.mem.MB}/${inRoom.mem && inRoom.mem.budgetMB} MB · Spitze ${inRoom.mem && inRoom.mem.spitzeMB} MB · k ${inRoom.mem && inRoom.mem.k} · Canvas ${inRoom.canvases} · Fehler ${errs.length}`);
}
await p.screenshot({ path: `${OUT}/ende.png` }).catch(() => {});
const last = R.samples[R.samples.length - 1] || {}, peak = Math.max(0, ...R.samples.map(s => (s.mem && s.mem.spitzeMB) || 0)), budget = (last.mem && last.mem.budgetMB) || 0;
const maxCanvas = Math.max(0, ...R.samples.map(s => s.canvases || 0)), back = R.samples.filter(s => s.tag === 'zurueck').map(s => s.canvases || 0), endCanvas = back[back.length - 1] || 0, firstCanvas = back[0] || 0;   // nur zurück auf der Erde vergleichen (Universum hat 2D-Kacheln)
R.checks = {
  keinAbsturz: !R.crashed,
  dreiDGeladen: !!boot.ready,
  keinKontextverlust: !R.samples.some(s => s.lost),
  speicherImBudget: peak <= budget * 1.35,     // Wächter reagiert nach Überschreitung, kleine Spitzen sind erlaubt
  keineSeitenfehler: errs.length === 0,
  grafikkontexteStabil: endCanvas <= firstCanvas + 1,   // Garage/Präsenz geben ihre Kontexte wieder frei
  dauer: (Date.now() - t0) >= MIN * 60e3 * .97,
};
R.peakMB = peak; R.budgetMB = budget; R.maxCanvas = maxCanvas; R.errors = errs.slice(0, 20);
fs.writeFileSync(OUT + '/report.json', JSON.stringify(R, null, 2));
const bad = Object.entries(R.checks).filter(([, v]) => !v).map(([k]) => k);
console.log('DAUERTEST', ENG, `${R.cycles} Runden, ${Math.round((Date.now() - t0) / 60e3)} min, Spitze ${peak}/${budget} MB, Canvas max ${maxCanvas}`, bad.length ? 'FEHLER: ' + bad.join(', ') : 'BESTANDEN');
await b.close(); process.exit(bad.length ? 1 : 0);
