/* JARVIS INFINITY 2080 · Startsequenz
   1. Absturzschutz und Fehlerprotokoll   2. Kern (Bus, Speicher, Ressourcen, Schnittstellen)
   3. Dienste in eigenen Fehlergrenzen    4. Oberfläche und Navigation
   Rendering startet zuletzt und nur bei Bedarf. */
import { OS } from './os.js';
import { createBus, createLog, createKernel } from './core/kernel.js';
import { createStore } from './core/store.js';
import { createGuard, bindGuardToPage } from './core/guard.js';
import { createResources } from './core/resources.js';
import { createRouter } from './core/router.js';
import { createApi } from './services/api.js';
import { h, fmtTime, toast } from './ui/dom.js';

const bus = createBus(), log = createLog();
const kernel = createKernel({ bus, log });
addEventListener('error', e => log.error('global', (e.error && e.error.stack) || e.message));
addEventListener('unhandledrejection', e => log.error('global', (e.reason && e.reason.stack) || e.reason));

const store = createStore();
const guard = createGuard();
bindGuardToPage(guard);
guard.run('start');
const resources = createResources({ bus, log, guard, store });
const api = createApi({ bus, log, store });
Object.assign(OS, { bus, log, kernel, store, guard, resources, api });
bus.on('entity:mode', m => { OS.entityMode = m; });
if (store.settings().motion === 'reduced') document.body.dataset.motion = 'reduced';
document.body.dataset.quality = resources.tier();
bus.on('gpu:tier', t => { document.body.dataset.quality = t.tier; });

/* Dienste: jeder in seiner Fehlergrenze */
const weather = await kernel.start('wetter', async () => (await import('./services/weather.js')).createWeather({ api, store, bus }));
await kernel.start('ki', async () => {
  const { createAI } = await import('./services/ai.js');
  const tools = {
    async jarvis_weather({ ort } = {}) { if (!weather) throw new Error('Wetterdienst ausgefallen'); const w = await weather.get({ ort }); return { status: w._status, ort: w.ort, jetzt: w.jetzt, tage: (w.tage || []).slice(0, 4), quelle: w.quelle }; },
    async jarvis_open({ ziel, bereich, modul } = {}) { const z = String(ziel || bereich || modul || '').toLowerCase(); const map = { system: '#/system', einstellungen: '#/einstellungen', welten: '#/welten', erde: '#/welten/erde', garage: '#/welten/garage', alltag: '#/welten/alltag', finanzen: '#/welten/finanzen', universum: '#/welten/universum', intelligenz: '#/welten/intelligenz', gedaechtnis: '#/welten/gedaechtnis', 'gedächtnis': '#/welten/gedaechtnis', finance: '#/welten/finanzen', market: '#/welten/finanzen' }; const k = Object.keys(map).find(k => z.includes(k)); if (!k) return { status: 'NICHT EINGERICHTET', hinweis: 'Diesen Bereich gibt es in INFINITY noch nicht.' }; setTimeout(() => { location.hash = map[k]; }, 1200); return { status: 'LIVE', geoeffnet: k }; },
    async jarvis_show_module(a) { return tools.jarvis_open(a); },
  };
  return createAI({ api, bus, log, tools });
});

/* Kopfzeile: Uhr und Wetter */
const chipTime = document.getElementById('chipTime'), chipWx = document.getElementById('chipWx');
const clock = () => { chipTime.textContent = fmtTime(); };
clock(); setInterval(clock, 15000);
bus.on('weather', w => { if (!w || !w.jetzt) { chipWx.textContent = 'Wetter offline'; chipWx.title = 'OFFLINE'; return; }
  chipWx.textContent = `${Math.round(w.jetzt.temp)}° ${w.jetzt.wetter || ''}`.trim(); chipWx.title = `${w._status} · ${w.ort && w.ort.name || 'Bern'} · ${w.quelle || 'Open-Meteo'}`; });
if (weather) weather.get().catch(() => {});

/* Navigation */
const routes = {
  home: { title: '', load: () => import('./ui/views/home.js') },
  welten: { title: 'Welten', load: () => import('./ui/views/worlds.js') },
  system: { title: 'System', load: () => import('./ui/views/system.js') },
  einstellungen: { title: 'Einstellungen', load: () => import('./ui/views/settings.js') },
};
const root = document.getElementById('view');
const router = createRouter({ root, routes, bus, log, onFault: (name, e) => h('section', { class: 'fault glass' },
  h('p', { class: 'eyebrow', text: 'Bereich nicht verfügbar' }), h('h1', { class: 'h2', text: 'Dieser Bereich konnte nicht geladen werden.' }),
  h('p', { class: 'muted small', text: String(e && e.message || e) }), h('a', { class: 'btn primary', href: '#/', text: 'Zur Zentrale' })) });
await router.start();

if (guard.hold3d) toast('3D-Präsenz pausiert: JARVIS wurde zweimal unerwartet beendet. Einschalten unter Einstellungen.', 6000);
else if (guard.safe) toast('Sicherer Modus: Nach einem unerwarteten Ende startet die Grafik sparsam.', 5000);
guard.stage('bereit');

/* Prüfschnittstelle für automatisierte Tests – enthält keine Schlüssel */
window.INFINITY = {
  build: OS.BUILD,
  state: () => ({ build: OS.BUILD, route: router.current().name, modules: kernel.status(), gpu: resources.snapshot(), entity: document.body.dataset.entity || 'css', guard: guard.raw(), interfaces: api.list().map(({ id, status }) => ({ id, status })), errors: log.items().filter(i => i.level === 'error').map(i => i.src + ': ' + i.msg.split('\n')[0]) }),
};
document.documentElement.dataset.ready = '1';
