/* JARVIS INFINITY 2080 · LIQUID REALITY · Startsequenz
   1. Absturzschutz und Fehlerprotokoll   2. Kern (Bus, Speicher, Ressourcen, Schnittstellen)
   3. Dienste in eigenen Fehlergrenzen    4. Shell, Startsequenz und Navigation
   Rendering startet zuletzt und nur bei Bedarf. */
import { zeile } from './mind/gewissheit.js';
import { OS } from './os.js';
import { createBus, createLog, createKernel } from './core/kernel.js';
import { createStore } from './core/store.js';
import { createGuard, bindGuardToPage } from './core/guard.js';
import { createResources } from './core/resources.js';
import { createRouter } from './core/router.js';
import { createApi } from './services/api.js';
import { createControl } from './mind/control.js';
import { createPresence } from './services/presence.js';
import { createFeedback } from './services/feedback.js';
import { h, toast } from './ui/dom.js';
import { verbinde } from './ui/himmel.js';

/* Alles, was gleich gebraucht wird, lädt nebeneinander statt nacheinander. Grosse Module (3D-Welt, Karte, Studio, Modelle) lädt erst die Ansicht, die sie braucht */
for (const m of ['./services/voice.js', './services/weather.js', './mind/memory.js', './mind/talks.js', './mind/ventures.js', './mind/forge.js', './mind/live.js', './services/konto.js', './mind/werkzeuge.js', './mind/wachen.js', './mind/lage.js', './services/ai.js', './ui/shell.js']) import(m).catch(() => {});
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
const control = createControl({ store, bus });
if (control.stopped()) api.halt();
const presence = createPresence({ bus, guard });
const feedback = createFeedback({ store });
Object.assign(OS, { bus, log, kernel, store, guard, resources, api, presence, feedback, control });
verbinde(OS); bus.on('entity:mode', m => { OS.entityMode = m; });
document.body.dataset.quality = resources.tier();
bus.on('gpu:tier', t => { document.body.dataset.quality = t.tier; });

/* Dienste: jeder in seiner Fehlergrenze */
const noop = { canListen: false, canSpeak: false, listen: () => false, speak: () => false, stopSpeaking() {}, interrupt() {}, dialog: () => false, resume() {}, talking: () => false, listening: () => false, speaking: () => false };
OS.voice = await kernel.start('stimme', async () => (await import('./services/voice.js')).createVoice({ bus, store, log, api })) || noop;
if (control.stopped() && OS.voice.halt) OS.voice.halt();
const weather = await kernel.start('wetter', async () => (await import('./services/weather.js')).createWeather({ api, store, bus }));
OS.weather = weather;
OS.memory = await kernel.start('gedächtnis', async () => (await import('./mind/memory.js')).createMemory({ store, bus, sinn: () => OS.sinn, themen: () => ['Onlyhair', 'NEXORA', 'Xwîn Serîno', 'Audi', 'JARVIS', ...(OS.ventures ? ['nexora', 'musik'].flatMap(k => OS.ventures.list(k)).map(x => x.name).filter(n => n && n.length > 3).slice(0, 80) : [])] }));
OS.tasks = await kernel.start('aufgaben', async () => (await import('./mind/memory.js')).createTasks({ store, bus }));
OS.talks = await kernel.start('gespräche', async () => { const t = (await import('./mind/talks.js')).createTalks({ store, bus, sinn: () => OS.sinn }); bus.on('ai:exchange', x => t.add(x.frage, x.antwort)); return t; });
OS.sinn = await kernel.start('sinn', async () => { const [{ createSinn }, { alsText }] = await Promise.all([import('./mind/sinn.js'), import('./mind/talks.js')]); return createSinn({ store, sparsam: () => store.settings().daten === 'spar', listen: { fakt: () => (OS.memory ? OS.memory.list().map(f => ({ text: f.text })) : []), gespraech: () => (OS.talks ? OS.talks.list().slice(0, 250).map(x => ({ text: alsText(x) })) : []) } }); });
OS.ventures = await kernel.start('zentralen', async () => (await import('./mind/ventures.js')).createVentures({ store, bus }));
OS.forge = await kernel.start('schmiede', async () => (await import('./mind/forge.js')).createForge({ store, bus, log, api }));
OS.live = await kernel.start('livedaten', async () => (await import('./mind/live.js')).createLive({ api, weather, tasks: OS.tasks, ventures: OS.ventures }));
OS.konto = await kernel.start('konto', async () => { const { createKonto } = await import('./services/konto.js'), M = OS.memory, T = OS.tasks, V = OS.ventures, G = OS.talks; return createKonto({ api, store, bus, log, module: { ...(M ? { fakt: { liste: M.list, setze: M.setze } } : {}), ...(T ? { aufgabe: { liste: T.alle, setze: T.setze } } : {}), ...(V ? { zentrale: { liste: V.alle, setze: V.setze } } : {}), ...(G ? { gespraech: { liste: G.list, setze: G.setze } } : {}) } }); });
/* Befunde der Agenten für den ersten Blick, höchstens alle zehn Minuten */
bus.on('werk', () => { if (OS.befundeAm && Date.now() - OS.befundeAm < 6e5) return; OS.befundeAm = Date.now(); OS.konto.tu('leitung', {}, 25000).then(d => { OS.befunde = d.befunde; bus.emit('befunde', d.befunde); }, () => {}); });
OS.geraet = await kernel.start('werkzeuge', async () => (await import('./mind/werkzeuge.js')).createWerkzeuge({ api, store, bus, tasks: OS.tasks, konto: OS.konto }));
OS.wachen = await kernel.start('wachen', async () => (await import('./mind/wachen.js')).createWachen({ store, bus, live: OS.live, stopped: () => control.stopped() }));
const { lage } = await import('./mind/lage.js');
/** Was der Boss jetzt wissen sollte, wichtigstes zuerst */
OS.lage = () => lage({ wx: weather && weather.current ? weather.current() : null, tasks: OS.tasks ? OS.tasks.open() : [], due: OS.ventures ? OS.ventures.due() : [], facts: OS.memory && store.settings().memoryConsent ? OS.memory.list() : [], wachen: OS.wachen ? OS.wachen.list() : [] });
OS.ai = await kernel.start('ki', async () => {
  const { createAI } = await import('./services/ai.js');
  const { PLACES } = await import('./services/voice.js'), { REGIE } = await import('./mind/regie.js'), { TUN } = await import('./mind/werkzeuge.js'), { tagVon } = await import('./mind/tagesplan.js'), { ago } = await import('./mind/talks.js'), { uebersetze } = await import('./mind/steuerung.js');
  const tools = {
    async jarvis_weather({ ort } = {}) { if (!weather) throw new Error('Wetterdienst ausgefallen'); const w = await weather.get({ ort }); return { status: w._status, ort: w.ort, jetzt: w.jetzt, tage: (w.tage || []).slice(0, 4), quelle: w.quelle }; },
    async jarvis_open({ ziel, bereich, modul, module } = {}) {
      const z = String(ziel || bereich || modul || module || '').toLowerCase().replace('finance', 'finanzen').replace('market', 'märkte').replace('office', 'projekte').replace('core', 'zentrale');
      const k = Object.keys(PLACES).find(k => z.includes(k));
      if (!k) return { status: 'NICHT EINGERICHTET', hinweis: 'Diesen Bereich gibt es in INFINITY noch nicht.' };
      setTimeout(() => (PLACES[k] === '#/portal' ? OS.openPortal() : OS.go(PLACES[k])), 1400);
      return { status: 'LIVE', geoeffnet: k, hinweis: k === 'garage' ? 'Die Fahrzeugdaten liegen hinter Face ID.' : '' };
    },
    async jarvis_show_module(a) { return tools.jarvis_open(a); },
    async jarvis_open_center(a) { return tools.jarvis_open(a); },
    async jarvis_open_vault() { setTimeout(() => OS.go('#/gedaechtnis'), 1200); return { status: 'LIVE', geoeffnet: 'Gedächtnis' }; },
    async jarvis_news_search({ thema } = {}) { const r = await OS.live.search(thema); return { status: 'LIVE', treffer: r.artikel.slice(0, 7).map(a => ({ titel: a.t, quelle: a.s, zeit: a.zeit })), stand: r.stand }; },
    async jarvis_world_briefing() { const r = await OS.live.news(); return { status: 'LIVE', meldungen: r.headlines.slice(0, 9).map(a => ({ titel: a.t, quelle: a.s })), stand: r.stand }; },
    async jarvis_market_lookup({ query } = {}) { const r = await OS.live.quotes(query), k0 = r.kurse.find(k => (k.serie || []).length > 5); if (k0) bus.emit('hologram:next', { name: 'kurve', werte: k0.serie.map(p => p[1]), sub: k0.n }); return { status: 'VERZÖGERT', quelle: r.quelle, kurse: r.kurse.filter(k => k.kurs != null).map(({ n, kurs, w, pct, zeit }) => ({ name: n, kurs, waehrung: w, veraenderung_prozent: pct, zeit: zeit && new Date(zeit).toISOString() })) }; },
    async jarvis_briefing() { const b = await OS.live.briefing(); return { status: 'LIVE', briefing: b.text }; },
    async jarvis_route({ ziel, start } = {}) { return OS.live.route(ziel, start); },
    async jarvis_planet({ planet } = {}) { const { planet: at, PLANETS } = await import('./mind/sky.js'); const n = PLANETS.find(p => p.toLowerCase() === String(planet).toLowerCase()); if (!n) return { status: 'NICHT EINGERICHTET', hinweis: 'Diesen Himmelskörper berechne ich nicht.' }; const p = at(n, new Date()); return { status: 'BERECHNET', planet: n, entfernung_erde_mio_km: Math.round(p.erde * 149.598), entfernung_sonne_mio_km: Math.round(p.sonne * 149.598), funklaufzeit_minuten: +(p.erde * 8.3167).toFixed(1) }; },
    async jarvis_memory_search({ frage } = {}) { return store.settings().memoryConsent ? { status: 'LIVE', treffer: OS.memory.find(frage).map(f => zeile(f, Date.now())) } : { status: 'NICHT EINGERICHTET', hinweis: 'Das Gedächtnis braucht erst die Zustimmung in den Einstellungen.' }; },
    async jarvis_memory_save({ kategorie, thema, inhalt } = {}) { const r = OS.memory.save([thema, inhalt].filter(Boolean).join(': '), kategorie); return r.ok ? { status: 'LIVE', gespeichert: true } : { status: 'NICHT GESPEICHERT', hinweis: { zustimmung: 'Erst die Zustimmung in den Einstellungen geben.', geheim: 'Passwörter, PINs, Karten- und Kontonummern speichere ich nie.' }[r.grund] || 'Leerer Inhalt.' }; },
    /* Erde (Phase 3): Befehle gehen an die offene Erde, sonst wird sie zuerst geöffnet */
    async jarvis_city_3d({ ort } = {}) { return earth({ type: 'earth', action: 'fly', ort }); },
    async jarvis_explore({ ort } = {}) { const r = await earth({ type: 'earth', action: 'fly', ort }); setTimeout(() => OS.earth && OS.earth.command({ type: 'earth', action: 'layer', layer: 'orte' }), 3500); return r; },
    async jarvis_flights({ ort } = {}) { if (ort) await earth({ type: 'earth', action: 'fly', ort }); return earth({ type: 'earth', action: 'layer', layer: 'flugzeuge' }); },
    async jarvis_satellites() { return earth({ type: 'earth', action: 'layer', layer: 'satelliten' }); },
  };
  async function earth(c) {
    if (OS.stadtStatt && await OS.stadtStatt(c)) return { status: 'LIVE', hinweis: 'Wird gezeigt. Menschen, Autos und Tiere sind simuliert.' };
    if (OS.earth) return { ...(await OS.earth.command(c)), hinweis: 'In der Erde angezeigt.' };
    OS.earthQueue = c; OS.go('#/welt/erde');
    return { status: 'LIVE', hinweis: 'Die Erde öffnet sich und fliegt hin. Live-Daten sind gekennzeichnet; Verkehr in der Stadt ist eine Simulation.' };
  }
  const context = (q, server = false) => { const f = OS.memory ? OS.memory.find(q) : [], a = OS.tasks ? OS.tasks.open().slice(0, 6) : [];
    const g = OS.talks ? OS.talks.find(q) : [], L0 = (f.length || g.length) && bus.emit('erinnert'), L = /\b(heute|morgen|ansteh|wichtig|plan|lage|tag|vergess)/i.test(q) ? OS.lage().slice(0, 4) : [];
    return [REGIE, store.settings().ohr === 'lokal' && OS.voice && OS.voice.ohrBereit() && OS.voice.dialogAn && OS.voice.dialogAn() && 'Der letzte Satz wurde mitgehört und auf dem Gerät erkannt: alles klein, ohne Satzzeichen, einzelne Wörter können falsch gehört sein. Erschliess den Sinn. Nur wenn der Sinn wirklich offen ist, frag kurz nach.', OS.geraet && !server && control.level() > 1 && !((store.read('denkt') || {}).ok) && TUN + ` Heute ist ${tagVon(Date.now())}.`, OS.ventures && OS.ventures.context(q), g.length && 'Aus früheren Gesprächen mit dem Boss (nur nutzen, wenn es passt; erwähne ruhig, wann es war): ' + g.map(x => `${ago(x.am, Date.now())}: Frage «${x.f}», Antwort «${x.a}»`).join(' | '), L.length && 'Das hast du selbst bemerkt: ' + L.map(x => x.text).join(' '), f.length && 'Vom Boss gemerkt (nur nutzen, wenn es zur Frage passt; ein Entscheid bindet, eine Vorliebe nicht, Früheres gilt nicht mehr): ' + f.map(x => zeile(x, Date.now())).join(' | '), a.length && /aufgabe|erinner|heute|morgen|tag|ansteh/i.test(q) && 'Offene Aufgaben: ' + a.map(x => x.text + (x.um ? ' (' + new Date(x.um).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }) + ')' : '')).join(' | ')].filter(Boolean).join('\n'); };
  /* Was der Boss auf dem Gerät eingetragen hat, geht nur mit, wenn er etwas dazu fragt */
  const lagebild = () => ({ ort: OS.geraet ? OS.geraet.wo() : null, termine: OS.tasks ? OS.tasks.open().filter(t => t.um && t.um > Date.now() - 36e5 && t.um < Date.now() + 8 * 864e5).slice(0, 20).map(t => ({ titel: t.text, start: t.um, art: 'aufgabe', ort: (t.text.match(/\b(?:in|nach)\s+([A-ZÄÖÜ][\wäöüé-]+)\s*$/) || [])[1] || '' })) : [], wahl: store.read('plan-wahl') || {} });
  /* Aktionen, die der Server vorschlägt, führt das Gerät aus */
  bus.on('voice:rechnet', n => { resources.schont = n > 0; });
  bus.on('ai:satz', m => { if (OS.voice.talking() || store.settings().speakReplies || ['fahren', 'karte'].includes(document.body.dataset.route)) OS.voice.satz(m.text, ['fahren', 'karte'].includes(document.body.dataset.route), m.privat); }); bus.on('ai:zwischen', m => { if (OS.voice.echt && OS.voice.echt()) return; /* Charon sagt selbst, dass er nachschaut */ if (OS.voice.talking() || store.settings().speakReplies) OS.voice.speak(m.text); }); bus.on('ai:message', m => { if (m.role === 'user') OS.voice.stopSpeaking(); });
  /* Der Server schläft nach kurzer Zeit ein. Sobald der Boss zu reden beginnt, wird er geweckt, dann ist er beim letzten Wort schon wach. */
  let wachAm = Date.now(); bus.on('ai:message', () => { wachAm = Date.now(); }); bus.on('voice:beginn', () => { if (Date.now() - wachAm > 6e4 && !control.stopped()) { wachAm = Date.now(); api.call('os', 'os?a=health', { timeout: 6000, retry: false }).catch(() => {}); } });
  /* Zwei Angaben widersprechen sich: genau eine Frage, drei klare Antworten */
  const nachfrage = OS.nachfrage = w => bus.emit('ai:message', { role: 'assistant', content: `Bisher hatte ich mir gemerkt: «${w.text}» Was gilt jetzt?`, local: true, privat: true, wahl: [['Das Neue', 'neu'], ['Das Bisherige', 'alt'], ['Beides stimmt', 'beide']].map(([text, x]) => ({ text, run: () => { const r = OS.memory.klaere(w.neu, x); if (r) toast(r.beide ? 'Gut, beides bleibt.' : `Gemerkt: ${r.gilt}`); } })) });
  bus.on('ai:aktion', a => { if (a.art === 'anschluss' && a.vorgabe && OS.konto) { const V = a.vorgabe, sag = (content, x = {}) => bus.emit('ai:message', { role: 'assistant', content, local: true, privat: true, ...x }); import('./ui/anschluss.js').then(({ freigabeKarte }) => freigabeKarte(V, { ja: async () => { try { const r = await OS.konto.tu('anschluss', { tun: 'ja', id: V.id }, 45000); if (OS.ai) OS.ai.dazu(`Freigegeben und ausgeführt: ${V.dienst}, ${V.werkzeug}`, String(r.ergebnis || '').slice(0, 1500)); sag(`Erledigt bei ${V.dienst}.`); } catch (e) { sag(e.message, { error: true }); } }, nein: async () => { await OS.konto.tu('anschluss', { tun: 'nein', id: V.id }).catch(() => {}); sag('Gut, ich lasse es.'); } })); return; } if (a.art === 'mailentwurf' && a.entwurf) { OS.entwurf = a.entwurf; bus.emit('entwurf'); if (!location.hash.startsWith('#/post')) setTimeout(() => OS.go('#/post'), 700); } if (a.art === 'liedton') { if (location.hash === '#/musik') bus.emit('liedton', a); else { OS.liedwunsch = a; setTimeout(() => OS.go('#/musik'), 500); } } else if (a.art === 'malen' && a.text) { if (location.hash === '#/studio/malen') bus.emit('malen', a); else { OS.malwunsch = a; setTimeout(() => OS.go('#/studio/malen'), 500); } } else if (a.art === 'studio' && a.id) { if (location.hash.startsWith('#/studio')) bus.emit('studio', a.id); else setTimeout(() => OS.go('#/studio/' + a.id), 900); } if (a.art === 'evolution' && OS.konto) import('./ui/views/evolution.js').then(m => m.treibe(a.id, () => bus.emit('evolution'))).then(e => { if (e) bus.emit('evolution:fertig', e); }); if (a.art === 'vorhaben' && OS.konto) OS.konto.treibe(); if (a.art === 'auftrag' && a.sofort && OS.konto) OS.konto.verfolge(a.auftrag); if (a.art === 'kurzbefehl' && a.name && OS.kurzbefehl) OS.kurzbefehl(a.name, a.eingabe); if (a.art === 'aufgabe' && OS.tasks && a.text) OS.tasks.add(a.text, a.um || null); else if (a.art === 'ort' && a.name) setTimeout(() => (OS.raum ? OS.raum.dive({ type: 'earth', action: 'fly', ort: a.name, lat: a.lat, lon: a.lon }) : OS.handle && earth({ type: 'earth', action: 'fly', ort: a.name })), 1600); else if (a.art === 'klaeren' && OS.memory) OS.memory.klaere(null, a.gilt); else if (a.art === 'merken' && OS.memory) { const tun = () => { const r = OS.memory.save(a.text, a.kategorie); if (r.widerspruch) nachfrage(r.widerspruch); return { status: r.ok ? 'LIVE' : 'NICHT GESPEICHERT', hinweis: r.ok ? '' : r.grund === 'geheim' ? 'Das speichere ich nie.' : 'Zuerst das Gedächtnis einschalten.' }; }; /* Hat er es ausdrücklich verlangt, wird nicht nochmals gefragt. Zurücknehmen geht jederzeit unter Gedächtnis */ if (a.frage) control.ask('Merken', a.text, tun); else tun(); } else if (a.art === 'raum') { const c = uebersetze(a.befehl, a.wert); if (c && OS.fuehre) setTimeout(() => OS.fuehre(c), 700); } else if (a.art === 'projekt' && OS.ventures) { const V = OS.ventures, k = a.bereich, da = V.list(k).find(i => i.name.toLowerCase() === a.name.toLowerCase()) || V.list(k).find(i => a.name.length > 3 && i.name.toLowerCase().includes(a.name.toLowerCase())), i = da || V.add(k, a); if (i) { if (a.schritt) V.step(k, i.id, a.schritt); if (da && (a.termin || a.betrag)) V.aendere(k, i.id, a); } } else if (/^auftrag/.test(a.art) && OS.konto) OS.konto.werk().catch(() => {}); });
  return createAI({ api, bus, log, tools, control, context, vorab: q => (OS.sinn ? OS.sinn.vorab(q) : null), geraet: OS.geraet, konto: OS.konto, lagebild, store });
});

/* Mac und Windows: Chrome und Edge bieten die Installation als eigenes Programm an */
addEventListener('beforeinstallprompt', e => { e.preventDefault(); OS.installiere = e; bus.emit('installierbar'); });
/* Shell und Startsequenz */
const { initShell } = await import('./ui/shell.js');
initShell();
bus.on('weather', w => { const t = w && w.jetzt && w.jetzt.schneehoehe; if (t != null) OS.schnee = Math.min(1, t / .06); });
if (weather) (globalThis.requestIdleCallback || (f => setTimeout(f, 1500)))(() => weather.get().catch(() => {}));

/* Navigation */
const routes = {
  home: { title: '', load: () => import('./ui/views/start.js') },
  raum: { title: 'Erde & Universum', load: () => import('./ui/views/raum.js') },
  gespraeche: { title: 'Gespräche', load: () => import('./ui/views/gespraeche.js') },
  tag: { title: 'Tagesplan', load: () => import('./ui/views/tag.js') },
  wetter: { title: 'Wetter', load: () => import('./ui/views/wetter.js') },
  orte: { title: 'Orte von oben', load: () => import('./ui/views/orte.js') },
  zuhause: { title: 'Smart Home', load: () => import('./ui/views/zuhause.js') },
  welt: { title: p => (p[0] || 'Welt').replace(/^./, c => c.toUpperCase()), load: () => import('./ui/views/world.js') },
  gedaechtnis: { title: 'Gedächtnis', load: () => import('./ui/views/memory.js') },
  agenten: { title: 'Agenten', load: () => import('./ui/views/agenten.js') },
  evolution: { title: 'Evolution', load: () => import('./ui/views/evolution.js') },
  akten: { title: 'Akten', load: () => import('./ui/views/akten.js') },
  buch: { title: 'Buch', load: () => import('./ui/views/buch.js') },
  radar: { title: 'Radar', load: () => import('./ui/views/radar.js') },
  post: { title: 'Post', load: () => import('./ui/views/post.js') },
  studio: { title: 'Studio', load: () => import('./ui/views/studio.js') },
  lage: { title: 'Deine Lage', load: () => import('./ui/views/lage.js') },
  video: { title: 'Musikvideo', load: () => import('./ui/views/video.js') },
  foto: { title: 'Fotostudio', load: () => import('./ui/views/foto.js') },
  rechnung: { title: 'Rechnung', load: () => import('./ui/views/rechnung.js') },
  wirkung: { title: 'Wirkung', load: () => import('./ui/views/wirkung.js') },
  zugang: { title: 'Bildschirme und Team', load: () => import('./ui/views/zugang.js') },
  musik: { title: 'Musik', load: () => import('./ui/views/musik.js') },
  fahren: { title: 'Fahren', load: () => import('./ui/views/fahren.js') },
  geld: { title: 'Anlegen', load: () => import('./ui/views/geld.js') },
  karte: { title: 'Karte', ohneRaum: true, load: () => import('./ui/views/karte.js') },
  finanzen: { title: 'Finanzen', load: () => import('./ui/views/tresor.js').then(m => ({ mount: r => m.mount(r, {}, 'finanzen') })) },
  onlyhair: { title: 'Onlyhair', load: () => import('./ui/views/tresor.js').then(m => ({ mount: r => m.mount(r, {}, 'onlyhair') })) },
  einrichten: { title: 'Einrichten', load: () => import('./ui/views/einrichten.js') },
  verbindung: { title: 'Verbindung', load: () => import('./ui/views/konto.js') },
  entwicklung: { title: 'Entwicklung', load: () => import('./ui/views/entwicklung.js') },
  geraet: { title: 'Geräteprüfung', load: () => import('./ui/views/geraet.js') },
  system: { title: 'System', load: () => import('./ui/views/system.js') },
  einstellungen: { title: 'Einstellungen', load: () => import('./ui/views/settings.js') },
};
/* Die 3D-Welt startet erst, wenn er sie öffnet, und wird beim Verlassen ganz abgebaut. Karte, Welt und Erdkugel teilen sich einen Grafikkontext, nie zwei zugleich */
const brauchtRaum = () => /^#\/(?:raum|welt\/erde)(?:\/|$)/.test(location.hash);
for (const n of ['raum', 'welt']) { const d = routes[n], l = d.load; d.load = async () => { if (brauchtRaum() && !(OS.space && OS.space.alive())) await OS.raumStart(); return l(); }; }
const root = document.getElementById('view');
const reduced = () => document.body.dataset.motion === 'reduziert' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const router = createRouter({ root, routes, bus, log, reduced,
  redirects: { welten: () => { location.replace('#/'); setTimeout(() => OS.openPortal(), 50); } },
  onFault: (name, e) => h('section', { class: 'space' }, h('div', { class: 'fault glass' },
    h('p', { class: 'eyebrow', text: 'Bereich nicht verfügbar' }), h('h2', { text: 'Dieser Bereich konnte nicht geladen werden.' }),
    h('p', { class: 'muted', style: { fontSize: '13px' }, text: String(e && e.message || e) }), h('a', { class: 'liquid-btn primary', href: '#/', text: 'Zur Startseite' }))) });
/* 3D-Welt: auf Abruf */
let raumLease = null, raumLauf = null;
const raumBauen = async () => {
  let canvas = document.getElementById('raum'), sp = null; if (canvas.dataset.alt) { const n = canvas.cloneNode(false); delete n.dataset.alt; canvas.replaceWith(n); canvas = n; } canvas.dataset.alt = '1';
  const lease = resources.request('raum', Math.min(150, resources.budgetMB), () => { raumLease = null; if (sp) { sp.dispose(); document.body.dataset.raum = 'aus'; } }); if (!lease.ok) { document.body.dataset.raum = 'bild'; log.info('raum', lease.reason); return null; } raumLease = lease.id;
  try { const { createSpace } = await import('./space/space.js'); sp = createSpace({ canvas, bus, log, resources, tier: resources.tier(), reduced }); document.body.dataset.raum = 'gl'; return sp; }
  catch (e) { document.body.dataset.raum = 'bild'; resources.release(lease.id); throw e; }
};
OS.space = null; document.body.dataset.raum = 'aus';
OS.raumStart = () => raumLauf || (raumLauf = (async () => { try { OS.space = await raumBauen(); trabanten(); } catch (e) { OS.space = null; log.warn('raum', e.message); } })().finally(() => { raumLauf = null; }));
bus.on('raum:aus', () => { document.body.dataset.raum = 'bild'; });
bus.on('route', () => { if (brauchtRaum() || !OS.space) return; OS.space = null; if (raumLease) resources.release(raumLease); });
const licht = () => import('./mind/sky.js').then(m => { const h = m.bodies(new Date(), 46.95, 7.45).sonne.alt; document.body.dataset.licht = h > 5 ? 'tag' : h > -7 ? 'rand' : 'nacht'; }).catch(() => {}); licht(); setInterval(licht, 6e5);
{ const lebt = f => { if (OS.space && OS.space.alive()) f(OS.space); }; if (OS.voice.unlock) addEventListener('pointerdown', OS.voice.unlock, { once: true, passive: true });
  bus.on('presence', s => lebt(R => { R.setState({ think: s.think || s.research || s.task ? 1 : 0, speak: s.speak ? 1 : 0, listen: s.listen ? 1 : 0, warn: s.warn ? 1 : 0 }); R.setState({ sleep: s.standby ? 1 : 0 }); })); bus.on('voice:pulse', v => lebt(R => R.pulse(Math.min(1, v * 2)))); }
/* Satelliten und Raumstation: Bahndaten höchstens zweimal am Tag und nur, wenn die 3D-Welt offen ist */
async function trabanten() { try { const K = 'inf:bahnen'; if (!OS.trabDaten) { let d = null; try { d = JSON.parse(localStorage.getItem(K)); } catch (e) {} if (!d || Date.now() - d.am > 432e5) { const r = await api.call('sats', 'sats?g=stations,visual', { timeout: 20000 }); d = { am: Date.now(), quelle: r.quelle, stand: r.stand, sats: r.sats }; try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) {} } OS.trabDaten = [d, await import('../vendor/satellite.es.js')]; } if (OS.space && OS.space.alive()) OS.space.trabanten(...OS.trabDaten); } catch (e) { log.info('raum', 'Keine Bahndaten: ' + e.message); } }
/* Ein alter Reiter soll nicht in der alten Erde aufwachen */
if (/^#\/welt\/erde/.test(location.hash) && store.read('startort') !== 'erde') history.replaceState(null, '', '#/');
await router.start();
/* Native Hülle: meldet Beginn und Ende des Gesprächs, damit der Ton über die AirPods läuft */
const huelle = globalThis.webkit && webkit.messageHandlers && webkit.messageHandlers.jarvis; if (huelle) bus.on('voice:dialog', on => huelle.postMessage({ was: on ? 'gespraech' : 'ende' }));
/* Mitteilung angetippt: direkt zum Plan oder Auftrag */
const ausMitteilung = url => { try { const q = new URL(url, location.href).searchParams; if (q.has('plan')) { OS.planTag = q.get('plan'); if (OS.raum) OS.raum.tag(OS.planTag); else OS.go('#/tag'); } else if (q.has('auftrag')) OS.go('#/verbindung'); else if (q.has('befund')) OS.go('#/agenten'); else if (q.has('briefing')) { if (OS.raum) OS.raum.sendung(); else { OS.nextSendung = true; OS.go('#/raum'); } } } catch (e) {} }; if (location.search) { ausMitteilung(location.href); history.replaceState(null, '', location.pathname + location.hash); } if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => e.data && e.data.typ === 'mitteilung' && ausMitteilung(e.data.url));

if (guard.hold3d) toast('3D-Präsenz pausiert: JARVIS wurde zweimal unerwartet beendet. Einschalten unter Einstellungen.', 6000);
else if (guard.safe) toast('Sicherer Modus: Nach einem unerwarteten Ende startet die Grafik sparsam.', 5000);
/* Beim Öffnen holt der Server nach, was fällig ist */
if (!control.stopped()) setTimeout(() => api.call('auth', 'os?a=wecken', { timeout: 58000, retry: false }).catch(() => {}), 6000);
guard.stage('bereit'); try { performance.mark('inf:bereit'); } catch (e) {}

/* Prüfschnittstelle für automatisierte Tests – enthält keine Schlüssel */
window.INFINITY = {
  build: OS.BUILD, get version() { return OS.version; },
  state: () => ({ build: OS.BUILD, route: router.current().name, mode: document.body.dataset.mode || null, presence: presence.current(), raum: OS.space ? OS.space.snapshot() : null, kugel: OS.himmel ? OS.himmel.stand() : null, ort: OS.raum ? OS.raum.place() : null, layer: document.body.dataset.layer || null,
    modules: kernel.status(), gpu: resources.snapshot(), entity: document.body.dataset.raum, guard: guard.raw(), phase: document.body.dataset.phase, wx: document.body.dataset.wx,
    interfaces: api.list().map(({ id, status }) => ({ id, status })), errors: log.items().filter(i => i.level === 'error').map(i => i.src + ': ' + i.msg.split('\n')[0]), earth: OS.earth ? OS.earth.state() : null }),
  earth: () => OS.earth, get karte() { return OS.karte || null; }, raum: () => OS.space, raumGo: id => OS.raum && OS.raum.travel(id),
};
/* Nur im Labor (Tests): Stimme und Ereignisse beobachten */
try { if (localStorage.getItem('inf:labor') === '1') Object.assign(window.INFINITY, { voice: OS.voice, bus, store, handle: OS.handle, listen: OS.listen, verlauf: () => (OS.ai ? OS.ai.history() : []) }); } catch (e) {}
document.documentElement.dataset.ready = '1';
/* Neue Fassungen: von selbst erkennen, ganz holen, im ruhigen Moment wechseln. Nie mitten im Gespräch, beim Schreiben oder unterwegs */
{ const { createVersion } = await import('./core/version.js'); let zuletzt = Date.now(); for (const n of ['pointerdown', 'keydown', 'input']) addEventListener(n, () => { zuletzt = Date.now(); }, { passive: true, capture: true });
  const cmd = document.getElementById('cmd'); OS.version = createVersion({ BUILD: OS.BUILD, bus, log, ruhig: () => !(OS.voice && (OS.voice.listening() || OS.voice.talking() || OS.voice.speaking())) && !document.body.dataset.fahrt && !document.body.dataset.tour && !OS.messung && !(cmd && cmd.value) && !document.querySelector('#view input:focus, #view textarea:focus') && (document.hidden || Date.now() - zuletzt > (performance.now() < 15000 ? 1500 : 12000)) }); OS.version.start().catch(e => log.info('version', e.message)); }
