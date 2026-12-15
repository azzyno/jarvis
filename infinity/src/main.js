/* JARVIS INFINITY 2080 · LIQUID REALITY · Startsequenz
   1. Absturzschutz und Fehlerprotokoll   2. Kern (Bus, Speicher, Ressourcen, Schnittstellen)
   3. Dienste in eigenen Fehlergrenzen    4. Shell, Startsequenz und Navigation
   Rendering startet zuletzt und nur bei Bedarf. */
import { OS } from './os.js';
import { createBus, createLog, createKernel } from './core/kernel.js';
import { createStore } from './core/store.js';
import { createGuard, bindGuardToPage } from './core/guard.js';
import { createResources } from './core/resources.js';
import { createRouter } from './core/router.js';
import { createApi } from './services/api.js';
import { createPresence } from './services/presence.js';
import { createFeedback } from './services/feedback.js';
import { h, toast } from './ui/dom.js';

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
const presence = createPresence({ bus, guard });
const feedback = createFeedback({ store });
Object.assign(OS, { bus, log, kernel, store, guard, resources, api, presence, feedback });
bus.on('entity:mode', m => { OS.entityMode = m; });
document.body.dataset.quality = resources.tier();
bus.on('gpu:tier', t => { document.body.dataset.quality = t.tier; });

/* Dienste: jeder in seiner Fehlergrenze */
const noop = { canListen: false, canSpeak: false, listen: () => false, speak: () => false, stopSpeaking() {}, listening: () => false, speaking: () => false };
OS.voice = await kernel.start('stimme', async () => (await import('./services/voice.js')).createVoice({ bus, store, log })) || noop;
const weather = await kernel.start('wetter', async () => (await import('./services/weather.js')).createWeather({ api, store, bus }));
OS.ai = await kernel.start('ki', async () => {
  const { createAI } = await import('./services/ai.js');
  const { PLACES } = await import('./services/voice.js');
  const tools = {
    async jarvis_weather({ ort } = {}) { if (!weather) throw new Error('Wetterdienst ausgefallen'); const w = await weather.get({ ort }); return { status: w._status, ort: w.ort, jetzt: w.jetzt, tage: (w.tage || []).slice(0, 4), quelle: w.quelle }; },
    async jarvis_open({ ziel, bereich, modul, module } = {}) {
      const z = String(ziel || bereich || modul || module || '').toLowerCase().replace('finance', 'finanzen').replace('market', 'finanzen');
      const k = Object.keys(PLACES).find(k => z.includes(k));
      if (!k) return { status: 'NICHT EINGERICHTET', hinweis: 'Diesen Bereich gibt es in INFINITY noch nicht.' };
      setTimeout(() => (PLACES[k] === '#/portal' ? OS.openPortal() : OS.go(PLACES[k])), 1400);
      return { status: 'LIVE', geoeffnet: k, hinweis: k === 'system' || k === 'einstellungen' || k === 'zentrale' ? '' : 'Diese Welt ist in INFINITY noch in Entwicklung.' };
    },
    async jarvis_show_module(a) { return tools.jarvis_open(a); },
    /* Erde (Phase 3): Befehle gehen an die offene Erde, sonst wird sie zuerst geöffnet */
    async jarvis_city_3d({ ort } = {}) { return earth({ type: 'earth', action: 'fly', ort }); },
    async jarvis_explore({ ort } = {}) { const r = await earth({ type: 'earth', action: 'fly', ort }); setTimeout(() => OS.earth && OS.earth.command({ type: 'earth', action: 'layer', layer: 'orte' }), 3500); return r; },
    async jarvis_flights({ ort } = {}) { if (ort) await earth({ type: 'earth', action: 'fly', ort }); return earth({ type: 'earth', action: 'layer', layer: 'flugzeuge' }); },
    async jarvis_satellites() { return earth({ type: 'earth', action: 'layer', layer: 'satelliten' }); },
  };
  async function earth(c) {
    if (OS.earth) return { ...(await OS.earth.command(c)), hinweis: 'In der Erde angezeigt.' };
    OS.earthQueue = c; OS.go('#/welt/erde');
    return { status: 'LIVE', hinweis: 'Die Erde öffnet sich und fliegt hin. Live-Daten sind gekennzeichnet; Verkehr in der Stadt ist eine Simulation.' };
  }
  return createAI({ api, bus, log, tools });
});

/* Shell und Startsequenz */
const { initShell, planIntro, showIntro } = await import('./ui/shell.js');
initShell();
const intro = planIntro(store);
let introUsed = false;
OS.takeIntro = () => { if (introUsed) return { ms: 700, variant: 0 }; introUsed = true; return intro; };   /* volle Entstehung nur beim Öffnen, danach kurzes Formen */
if (weather) weather.get().catch(() => {});

/* Navigation */
const routes = {
  home: { title: '', load: () => import('./ui/views/home.js') },
  welt: { title: p => (p[0] || 'Welt').replace(/^./, c => c.toUpperCase()), load: () => import('./ui/views/world.js') },
  system: { title: 'System', load: () => import('./ui/views/system.js') },
  einstellungen: { title: 'Einstellungen', load: () => import('./ui/views/settings.js') },
};
const root = document.getElementById('view');
const reduced = () => document.body.dataset.motion === 'reduziert' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const router = createRouter({ root, routes, bus, log, reduced,
  redirects: { welten: () => { history.replaceState(null, '', '#/'); OS.go && OS.go('#/'); setTimeout(() => OS.openPortal(), 50); } },
  onFault: (name, e) => h('section', { class: 'space' }, h('div', { class: 'fault glass' },
    h('p', { class: 'eyebrow', text: 'Bereich nicht verfügbar' }), h('h2', { text: 'Dieser Bereich konnte nicht geladen werden.' }),
    h('p', { class: 'muted', style: { fontSize: '13px' }, text: String(e && e.message || e) }), h('a', { class: 'liquid-btn primary', href: '#/', text: 'Zur Zentrale' }))) });
if (router.current().name === 'home') showIntro(intro, bus); else introUsed = true;
await router.start();

if (guard.hold3d) toast('3D-Präsenz pausiert: JARVIS wurde zweimal unerwartet beendet. Einschalten unter Einstellungen.', 6000);
else if (guard.safe) toast('Sicherer Modus: Nach einem unerwarteten Ende startet die Grafik sparsam.', 5000);
guard.stage('bereit');

/* Prüfschnittstelle für automatisierte Tests – enthält keine Schlüssel */
window.INFINITY = {
  build: OS.BUILD,
  state: () => ({ build: OS.BUILD, route: router.current().name, mode: document.body.dataset.mode || null, presence: presence.current(), form: store.settings().form, portal: OS.portalOpen(), layer: document.body.dataset.layer || null,
    modules: kernel.status(), gpu: resources.snapshot(), entity: document.body.dataset.entity || 'css', guard: guard.raw(), phase: document.body.dataset.phase, wx: document.body.dataset.wx,
    interfaces: api.list().map(({ id, status }) => ({ id, status })), errors: log.items().filter(i => i.level === 'error').map(i => i.src + ': ' + i.msg.split('\n')[0]), earth: OS.earth ? OS.earth.state() : null }),
  earth: () => OS.earth,
};
document.documentElement.dataset.ready = '1';
