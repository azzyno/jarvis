/* Shell: Befehlskapsel, Portal zu den Welten, Kopfzeile, Umgebungslicht, Tastatur, Gesten, Sprachbefehle, Startsequenz. */
import { h, toast } from './dom.js';
import { unfold, swipeDown, edgeBack, initLight } from './liquid.js';
import { ambience, hints as hintsFor } from '../services/context.js';
import { parseCommand } from '../services/voice.js';
import { vertraulich } from '../mind/vertraulich.js';
import { ago } from '../mind/talks.js';
import { thema } from '../mind/themaort.js';
import { parseIntent } from '../mind/intents.js';
import { parseScene } from '../mind/regie.js';
import { KOSMOS, mention } from '../mind/kosmos.js';
import { OS } from '../os.js';
import { zielFuer } from '../mind/bereiche.js';
import { createLeiste } from './leiste.js';
import { createWelle } from './welle.js';
import { symbol } from './symbole.js';
import { glasNeu } from './himmel.js';

const $ = s => document.querySelector(s);
const reduced = () => document.body.dataset.motion === 'reduziert' || matchMedia('(prefers-reduced-motion: reduce)').matches;

import { schau } from '../mind/steuerung.js';
import { sofort } from '../mind/sofort.js';
import { createRede } from './rede.js';
export function initShell() {
  const { bus, store, voice, feedback, ai } = OS;
  initLight();
  const input = $('#cmd'), send = $('#sendBtn'), mic = $('#micBtn'), form = $('#capsule'); send.append(symbol('senden'));

  /* ---------- Einstellungen → Körper-Attribute ---------- */
  const applySettings = s => {
    document.body.dataset.motion = s.motion === 'reduziert' || s.motion === 'reduced' ? 'reduziert' : '';
    document.body.dataset.particles = s.particles ? 'an' : 'aus';
  };
  applySettings(store.settings()); store.onChange(applySettings);

  /* ---------- Umgebungslicht aus Tageszeit und echtem Wetter ---------- */
  let wx = null;
  const amb = () => ambience(new Date(), wx);
  OS.ambience = amb;
  function applyAmbience() {
    const a = amb(), r = document.documentElement.style;
    r.setProperty('--sky-1', a.css[0]); r.setProperty('--sky-2', a.css[1]); r.setProperty('--sky-3', a.css[2]);
    document.body.dataset.phase = a.phase; document.body.dataset.wx = a.kind;
    bus.emit('ambience', a);
  }
  applyAmbience(); setInterval(applyAmbience, 5 * 60e3);
  bus.on('weather', w => { wx = w; applyAmbience(); bus.emit('hints'); });
  OS.hints = () => hintsFor(new Date(), wx, { offline: !navigator.onLine, chatDown: OS.presence.facts().chatDown, safeMode: OS.guard.safe });
  const net = () => { document.body.dataset.net = navigator.onLine ? 'online' : 'offline'; bus.emit('hints'); };
  addEventListener('online', net); addEventListener('offline', net); net();

  OS.openWeather = openWeather;
  function openWeather(origin) {
    unfold(origin, sh => {
      if (!wx || !wx.jetzt) { sh.append(h('h2', { text: 'Wetter' }), h('p', { class: 'lead', text: 'Gerade keine Wetterdaten verfügbar.' }), h('span', { class: 'badge', 'data-s': 'OFFLINE', text: 'OFFLINE' })); return; }
      const j = wx.jetzt, st = (wx.stunden || []).slice(0, 8);
      sh.append(h('p', { class: 'eyebrow', text: (wx.ort && wx.ort.name) || 'Bern' }),
        h('h2', { text: `${Math.round(j.temp)}° · ${j.wetter || ''}` }),
        h('p', { class: 'lead', text: `Gefühlt ${Math.round(j.gefuehlt ?? j.temp)}° · Wind ${Math.round(j.wind || 0)} km/h${j.boeen ? ' · Böen ' + Math.round(j.boeen) + ' km/h' : ''}` }),
        h('div', { class: 'rows' }, st.map(s => h('div', { class: 'row' }, h('div', {}, h('b', { text: s.zeit }), h('small', { text: s.wetter || '' })), h('span', { class: 'kv', text: `${Math.round(s.temp)}° · ${s.regen_prozent ?? 0} %` })))),
        h('p', { class: 'muted', style: { fontSize: '12px', marginTop: '10px' } }, h('span', { class: 'badge', 'data-s': wx._status, text: wx._status }), ' ', `Quelle: ${wx.quelle || 'Open-Meteo'}`));
    }, { label: 'Wetter', bus, feedback });
  }

  addEventListener('scroll', () => { scrollY > 60 ? document.body.dataset.scrolled = '' : delete document.body.dataset.scrolled; }, { passive: true });

  /* ---------- Tastatur (iPhone): Kapsel bleibt über der Bildschirmtastatur ---------- */
  if (globalThis.visualViewport) {
    const vv = visualViewport, upd = () => { const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop); document.documentElement.style.setProperty('--kb', (kb > 60 ? kb : 0) + 'px'); glasNeu(400); };
    vv.addEventListener('resize', upd); vv.addEventListener('scroll', upd);
  }

  /* ---------- Kapsel: Eingabe, Senden, Stimme ---------- */
  const writing = on => { on ? document.body.dataset.write = '' : delete document.body.dataset.write; glasNeu(500); }; input.addEventListener('focus', () => writing(true)); input.addEventListener('blur', () => writing(false));
  const syncBtns = () => { const has = !!input.value.trim(); send.hidden = !has; mic.hidden = has && voice.canListen; if (!voice.canListen) mic.hidden = true; };
  syncBtns();
  input.addEventListener('input', syncBtns);
  input.addEventListener('focus', () => bus.emit('input:focus', true));
  input.addEventListener('blur', () => bus.emit('input:focus', false));
  form.addEventListener('submit', e => { e.preventDefault(); const t = input.value; input.value = ''; syncBtns(); if (t.trim()) { input.blur(); writing(false); } handle(t, 'text'); });
  mic.addEventListener('click', () => OS.listen());
  bus.on('voice:listening', on => { mic.setAttribute('aria-pressed', String(on)); });
  bus.on('voice:final', (t, zusammen) => handle(t, 'voice', zusammen === true));
  bus.ruhe = () => !voice.speaking() && document.body.dataset.versteht == null; bus.on('voice:versteht', on => { on ? document.body.dataset.versteht = '' : delete document.body.dataset.versteht; });
  let ohrT = 0; bus.on('ohr:laden', k => { if (k < 0) return toast('Mein Gehör konnte nicht geladen werden. Vorerst hört das iPhone zu.', 6000); if (k >= 1) { if (ohrT) toast('Mein Gehör ist bereit. Ab jetzt bleibt deine Stimme auf dem iPhone.', 5000); ohrT = 0; return; } if (store.read('ohr-da')) return; if (Date.now() - ohrT > 3000) { ohrT = Date.now(); toast(`Ich lade mein Gehör, einmalig: ${Math.round(k * 100)} Prozent. Du kannst schon reden.`, 4000); } });
  let laedt = 0; bus.on('stimme:laden', ({ s, k }) => { if (k >= 1) { if (laedt) toast(s === 'ku' ? 'Kurdische Stimme bereit.' : 'Meine Stimme ist bereit. Sie bleibt auf deinem iPhone.', 4000); laedt = 0; return; } if (Date.now() - laedt > 2500) { laedt = Date.now(); toast(`Ich lade meine ${s === 'ku' ? 'kurdische ' : ''}Stimme, einmalig: ${Math.round(k * 100)} Prozent`, 4000); } });
  bus.on('voice:error', msg => { toast(msg); feedback.haptic('warn'); });

  /* Apple startet Kurzbefehle aus einer Webseite nur auf einen Tipp. Darum der Knopf, nie von selbst */
  OS.kurzbefehl = async (name, eingabe = '') => { const { adresse, apple } = await import('../mind/kurzbefehle.js'); if (!apple()) return toast(`«${name}» startest du auf dem iPhone.`, 5000); toast(`Kurzbefehl «${name}»`, 15000, { text: 'Starten', run: () => { location.href = adresse(name, eingabe); } }); };
  async function handle(text, via, zusammen = false) {
    text = String(text || '').trim(); if (!text) return;
    { const z = zielFuer(text); if (z) { folgte = z; folgteAm = Date.now(); feedback.both('light', 'tap'); if (voice.talking()) voice.stopSpeaking(); if (ai) ai.dazu(text, 'Offen.'); bus.emit('rede:zu'); setTimeout(() => voice.resume(), 600); return go(z); } }
    if (/stern|wo (?:steht|ist) (?:der |die |das )?\p{Lu}|am himmel|im (?:süden|norden|osten|westen)/iu.test(text) && !OS.karte) try { const m = await import('../mind/sternbilder.js'), p = (OS.geraet && OS.geraet.wo && OS.geraet.wo()) || { lat: 46.948, lon: 7.4474 }, a = m.himmelFrage(text, await m.ladeBilder(), new Date(), p.lat, p.lon); if (a) { if (voice.talking()) voice.stopSpeaking(); if (ai) ai.dazu(text, a); return reply(a); } } catch (e) {}
    if (/von oben|aus der luft|flieg\w*\s+(?:mich\s+|mit mir\s+)?über|flug über|vogelperspektive/i.test(text) && text.split(/\s+/).length < 12) { const o = await OS.vonOben(text); if (o) { folgte = o.name; folgteAm = Date.now(); feedback.both('light', 'tap'); if (voice.talking()) voice.stopSpeaking(); if (await OS.fliege(o)) { if (ai) ai.dazu(text, `${o.name} ist von oben zu sehen, aus dem 3D-Modell von swisstopo.`); return; } /* Ohne 3D: echte Aufnahmen, und er sagt es */ const { zeigeStrasse } = await import('./strasse.js'); if (await zeigeStrasse(o)) return reply('Dieses Gerät zeigt gerade kein 3D. Dafür habe ich echte Aufnahmen.'); return reply('Dieses Gerät zeigt gerade kein 3D, und freie Aufnahmen finde ich von dort keine.'); } }
    if (/^(?:jarvis,? )?(?:zeig|flieg|besuch|schau|wie sieht)/i.test(text) && text.split(/\s+/).length < 8 && !/wetter|weg nach|fahr|zug|stau|salon/i.test(text)) { const o = (await import('../stadt/orte.js')).fotoOrt(text); if (o) { folgte = o.name; folgteAm = Date.now(); feedback.both('light', 'tap'); if (voice.talking()) voice.stopSpeaking(); if (await OS.fliege({ name: o.name, text: o.text, lat: o.lat, lon: o.lon }, [], [], () => region(o)) || await region(o)) { if (ai) ai.dazu(text, `${o.name} ist zu sehen. ${o.text}`); return; } OS.schauziel = { name: o.name, lat: o.lat, lon: o.lon }; go('#/karte'); return reply(`Von ${o.name} finde ich keine freien Aufnahmen. Hier ist die Karte.`); } }
    { const KB = await import('../mind/kurzbefehle.js'), n = KB.passt(text, store.read('kurzbefehle') || []); if (n || KB.hausfrage(text)) { if (voice.talking()) voice.stopSpeaking(); const a = n ? (OS.kurzbefehl(n), KB.apple() ? `«${n}» ist bereit. Ein Tipp, dann läuft es.` : `«${n}» läuft nur auf deinem iPhone oder Mac.`) : 'Dafür brauche ich einen Kurzbefehl von Apple, kostenlos. Leg ihn einmal an und sag mir den Namen. Der Weg steht beim Einrichten unter Zuhause schalten.'; if (ai) ai.dazu(text, a); if (!n) toast('Zuhause schalten', 9000, { text: 'Einrichten', run: () => go('#/einrichten') }); return reply(a); } }
    /* Läuft gerade die Frage, welche Notiz gilt? Dann ist «das Neue» die Antwort darauf */
    if (OS.memory && OS.memory.offen && OS.memory.offen() && text.split(/\s+/).length < 6) { const t = text.toLowerCase(), w = /\bbeide[ss]?\b/.test(t) ? 'beide' : /\b(?:neu\w*|zweite)\b/.test(t) ? 'neu' : /\b(?:alt\w*|bisherig\w*|erste|vorher)\b/.test(t) ? 'alt' : null; if (w) { bus.emit('ai:message', { role: 'user', content: text, local: true }); const r = OS.memory.klaere(null, w); return reply(r ? r.beide ? 'Gut, beides bleibt.' : `Gemerkt: ${r.gilt}` : 'Das ist schon geklärt.'); } }
    { const a = sofort(text); if (a) { if (voice.talking()) voice.stopSpeaking(); if (ai) ai.dazu(text, a); return reply(a); } }   /* Uhrzeit, Datum, Rechnen, Dank: sofort, ohne Netz */
    if (OS.karte && OS.karte.vorschlag && OS.karte.vorschlag()) { const t = text.toLowerCase().trim(), ja = /^(?:ja|jo|erê|belê|gern|ok|okay|mach|wechs|nimm|fahr)/.test(t), nein = /^(?:nein|nei|na\b|bleib|lass|nicht)/.test(t); if (ja || nein) { bus.emit('ai:message', { role: 'user', content: text, local: true }); return OS.karte.wechsle(ja); } }
    { const s = schau(text); if (s) { feedback.both('light', 'tap'); if (voice.talking()) voice.stopSpeaking(); bus.emit('ai:message', { role: 'user', content: text, local: true }); if (ai) ai.dazu(text, 'Ich zeige es dir.'); return OS.fuehre(s); } }
    let it = parseIntent(text), sc = it ? null : parseScene(text);
    /* Sofort auf dem Gerät: Bewegung im Raum, Stopp, Not-Aus. Alles andere versteht JARVIS im Zusammenhang, sobald der Server mitdenkt. Lange Sätze gehen nie an eine feste Regel. */
    const klug = (store.read('denkt') || {}).ok || text.split(/\s+/).length > 13;
    if (klug && it && !['stop', 'halt', 'release', 'dialog', 'go', 'ort', 'sendung', 'fahren'].includes(it.type)) it = null; if (it && it.type === 'research' && OS.konto && OS.konto.an() && navigator.onLine) it = null;   /* Recherchen macht der Server gründlich, nicht die Schlagzeilen-Suche */
    if (klug && sc && ['wache', 'lage', 'gespraeche'].includes(sc.type)) sc = null;
    if (sc) { feedback.both('light', 'tap'); return scene(sc, text); }
    if (it) { feedback.both('light', 'tap'); closePortal(true); return act(it, text); }
    const c = klug && text.split(/\s+/).length > 6 ? null : parseCommand(text);
    if (c) {
      setTimeout(() => voice.resume(), 900);
      feedback.both('light', 'tap');
      if (c.type === 'back') return history.back();
      if (c.type === 'earth') { if (await OS.stadtStatt(c)) return; if (OS.earth) { OS.earth.command(c); return; } if (c.action === 'weather' && /^bern$/i.test(c.ort || 'bern')) return wetterHier(text); if (OS.raum) return OS.raum.dive(c); OS.earthQueue = c; return go('#/welt/erde'); }
      if (c.type === 'ort') { return zumRaum(c.ort); }
      if (c.to === '#/portal') return openPortal();
      closePortal(true); return go(c.to);
    }
/* Er bleibt, wo du bist: Das Gespräch läuft über jeder Ansicht weiter (ui/rede.js). Die Ansicht wechselt nur, wenn er etwas sehen will */
    if (OS.raum && imRaum() && mention(text) && mention(text) !== 'zentrum') OS.raum.visit(mention(text));
    else if (!imRaum() && location.hash !== '#/fahren' && (/\b(?:universum|weltall|sonnensystem|galaxien?|milchstrasse)\b/i.test(text) || (mention(text) && /\b(?:zeig\w*|flieg\w*|reis\w*|bring\w*|öffne\w*|besuch\w*|sehen|anschauen)\b/i.test(text)))) { const z = mention(text); if (await zumRaum('universum') && z) OS.raum.visit(z); }
    return ai ? ai.send(text, { ersetzt: zusammen }) : toast('Die KI-Schicht ist gerade nicht verfügbar.');
  }
  OS.handle = handle;
  /* Echtzeitgespräch: Charon ruft für Daten und Aufträge denselben Weg wie jede getippte Frage; was er allein beantwortet, kommt in denselben Verlauf */
  if (voice.helfer) Object.assign(voice.helfer, { ausfuehren: t => handle(t, 'voice'), verlauf: () => (ai ? ai.history().filter(m => (m.role === 'user' || m.role === 'assistant') && m.content && !m.privat && (voice.privatFrei() || !vertraulich({ text: m.content }))).slice(-8).map(m => ({ role: m.role, content: String(m.content).slice(0, 260) })) : []), wo: () => (OS.raum ? OS.raum.place() : document.body.dataset.route) || '', frueher: () => (OS.talks ? OS.talks.list().filter(x => Date.now() - x.am > 6e5 && (voice.privatFrei() || !vertraulich({ text: x.a, frage: x.f }))).slice(0, 6).map(x => `${ago(x.am, Date.now())}: ${x.f} → ${x.a}`.slice(0, 200)) : []) });
  /* Beim ersten vertraulichen Satz einmal fragen, nie still ändern */
  bus.on('voice:privat', () => { if (store.settings().charonPrivat !== undefined || store.read('privat-gefragt') || store.settings().stimme !== 'jarvis') return; store.write('privat-gefragt', 1); setTimeout(() => toast('Das ist vertraulich, darum spricht es dein iPhone selbst und nicht Charon über Google.', 14000, { text: 'Charon erlauben', run: () => { store.set({ charonPrivat: true }); toast('Gut. Ab jetzt spricht Charon auch Vertrauliches.'); } }), 900); });
  bus.on('voice:schlummert', on => { if (on && !store.read('schlummer-erklaert')) { store.write('schlummer-erklaert', 1); toast('Ich döse. Sobald du sprichst, höre ich wieder zu, bis zu dreissig Minuten lang. Ein Tipp beendet das Gespräch.', 9000); } });
  bus.on('voice:zurueck', an => toast(an ? 'Ich höre wieder zu.' : 'Tipp einmal, dann höre ich weiter zu.', 4000));
  /* Die Welt geht mit: Worum es im Gespräch geht, erscheint um den Boss herum, egal ob Charon selbst antwortet oder das Werkzeug ruft */
  let folgte = '', folgteAm = 0; const jetztDort = async (id, dann) => { const R = OS.raum || await zumRaum(id); if (R && dann) dann(R); };
  /* Im Echtzeitgespräch antwortet Charon selbst. Ein ausdrücklicher Wunsch («zeig mir …», «öffne …») öffnet auch dann die Ansicht, aus jeder heraus. Alles andere lässt sie stehen */
  const WUNSCH = /\b(?:zeig\w*|flieg\w*|reis\w*|bring\w*|öffne\w*|besuch\w*|geh\w* (?:nach|zu)|schau\w* wir)\b/i;
  OS.folge = async text => { if (document.body.dataset.fahrt || document.body.dataset.strasse != null) return null; const frisch = k => { if (k === folgte && Date.now() - folgteAm < 25000) return false; folgte = k; folgteAm = Date.now(); return true; };
    { const z = zielFuer(text); if (z) { if (frisch(z)) go(z); return z; } if (WUNSCH.test(text) && String(text).split(/\s+/).length < 12) { const s = mention(text); if (s) { if (frisch(s)) await jetztDort('universum', R => R.visit(s)); return s; } const o = thema(text); if (o && o.ort) { if (!frisch(o.ort)) return null; if (await OS.stadtStatt({ type: 'earth', action: 'fly', ort: o.ort, nur: true })) return o.ort; try { const { findeOrt } = await import('./views/karte.js'), y = await findeOrt(o.ort); if (!y) return null; OS.schauziel = y; location.hash.startsWith('#/karte') ? bus.emit('fahrziel') : go('#/karte'); return y.name; } catch (e) { return null; } } } }
    if (document.body.dataset.route !== 'raum') return null; const g = thema(text), k = g && !g.ort && g; /* Ein erwähnter Ort öffnet nichts. Orte kommen nur, wenn er sie sehen will */ if (!k || k === folgte && Date.now() - folgteAm < 25000) return null; folgte = k; folgteAm = Date.now();
    if (g === 'finanzen') return null; if (g === 'firmen') { await jetztDort(null, R => R.unternehmen()); return k; } if (g === 'universum' && mention(text)) { await jetztDort('universum', R => R.visit(mention(text))); return k; } await jetztDort(g, R => R.follow(g)); return k; };
  bus.on('ai:message', m => { if (m.role === 'user' && m.content && !m.bild) OS.folge(m.content); });
  bus.on('voice:gespraech', x => { if (ai && x.frage) { ai.dazu(x.frage, x.antwort); bus.emit('ai:exchange', x); } });
  /* ---------- Regie: gesprochene Sätze bewegen den Raum sofort, ohne Sprachmodell ---------- */
  async function scene(c, said = '') {
    const say = t => { if (said) reply(t); else voice.resume(); };
    if (c.type === 'flug') { if (await OS.stadtStatt({ type: 'earth', action: 'fly', ort: c.ort })) return; if (OS.earth) return OS.earth.command({ type: 'earth', action: 'fly', ort: c.ort }); if (OS.raum) return OS.raum.dive({ type: 'earth', action: 'fly', ort: c.ort }); return; }
    if (c.type === 'ruf') { voice.talking() ? voice.speak('Ja, Boss?') : OS.listen(); return; }
    if (c.type === 'messen') { OS.geraetStart = true; go('#/geraet'); return; }
    if (c.type === 'himmelszeit') { if (!OS.resources.allowed3d()) return say('Dafür brauche ich die 3D-Ansicht, Boss.'); const R = await zumRaum('universum'); return R && R.himmelszeit(c.datum); }
    if (c.type === 'reise') { if (!OS.resources.allowed3d()) return say('Dafür brauche ich die 3D-Ansicht, Boss.'); const R = await zumRaum('universum'); return R && R.reise(); }
    if (c.type === 'zuhause') { try { const r = await OS.geraet.zuhause({ ort: c.ort }); return say(`Gut. Ich rechne ab jetzt ab ${r.gemerkt}. Das bleibt auf diesem Gerät.`); } catch (e) { return say(`Den Ort «${c.ort}» finde ich nicht, Boss.`); } }
    if (c.type === 'lage') { const l = OS.lage(); return say(l.length ? l.slice(0, 3).map(x => x.text).join(' ') : 'Nichts Dringendes, Boss. Keine Frist, keine offene Aufgabe für heute.'); }
    if (c.type === 'gespraeche') { if (!store.settings().memoryConsent) return say('An frühere Gespräche erinnere ich mich erst, wenn du das Gedächtnis einschaltest. Alles bleibt auf diesem Gerät.'); return say((OS.talks && OS.talks.recap(c.wann)) || 'Dazu habe ich nichts gespeichert, Boss.'); }
    if (c.type === 'wache') { const w = OS.wachen && OS.wachen.add(c); return say(w ? `Ich beobachte ${w.name}. ${w.wert != null ? `Ich melde mich ${w.ueber ? 'über' : 'unter'} ${w.wert.toLocaleString('de-CH')}` : 'Ich melde mich ab drei Prozent Bewegung am Tag'}, solange JARVIS offen ist.` : `Zu «${c.was}» kenne ich kein Kürzel. Beobachten kann ich Aktien, Indizes, Währungen und Krypto.`); }
    if (!imRaum()) { OS.nextPlace = c.type === 'ort' ? c.ort : c.type === 'kosmos' ? 'universum' : null; OS.nextZiel = c.ziel || null; go('#/raum'); if (c.type === 'kosmos') say(`${KOSMOS[c.ziel].name}. ${KOSMOS[c.ziel].fakt}`); else voice.resume(); return; }
    const R = OS.raum; if (!R) return;
    if (c.type === 'ort') { R.travel(c.ort); return voice.resume(); }
    if (c.type === 'kosmos') { if (R.place() === 'universum' || OS.space) { R.visit(c.ziel); return say(`${KOSMOS[c.ziel].name}. ${KOSMOS[c.ziel].fakt}`); } return say(KOSMOS[c.ziel].fakt); }
    if (c.type === 'blick') { R.look(c.was); return voice.resume(); }
    if (c.type === 'zeit') { const t = await R.time(c); return say(t || 'So weit reicht die Prognose nicht, Boss.'); }
    if (c.type === 'sparen') return say(await R.save(c.betrag));
  }
  /** Was JARVIS selbst beschlossen hat (mind/steuerung.js). Redet nicht dazwischen: Er spricht schon. */
  /* Ohne 3D: dieselben Ereignisse, einfach erzählt */
  async function lageErzaehlt() { try { const d = await OS.api.call('news', 'os?a=weltereignisse', { timeout: 45000 }), L = d.ereignisse || [], N = L.filter(e => e.art === 'news').slice(0, 3), K = L.filter(e => e.art !== 'news').slice(0, 1); reply([...N.map(e => `${e.titel}. ${e.satz || (e.meldungen && e.meldungen[0] ? `${e.meldungen[0].s} meldet: ${e.meldungen[0].t}.` : '')}`), ...K.map(e => `${e.titel}, ${e.ort}, laut ${e.quelle}.`)].join(' ') || 'Gerade liegen mir keine Meldungen vor, Boss.'); } catch (e) { reply('Ich erreiche die Nachrichtenquellen gerade nicht, Boss.'); } }
  /* Orte: vermessene Städte in der lebenden Stadt, alles andere auf der Karte. Die alte Erde zeigt nur noch Weltlage, Wetter und Ebenen */
  /* Ohne 3D gibt es trotzdem echte Aufnahmen */
  const ortFoto = async (stadt, station) => { const [{ STAEDTE, FOTOORTE }, { zeigeStrasse }] = await Promise.all([import('../stadt/orte.js'), import('./strasse.js')]), C = STAEDTE[stadt], k = station || C.start, P = C.stationen[k]; return !!await zeigeStrasse({ name: P.name === 'Zentrum' ? C.name : P.name, text: P.text, lat: P.lat, lon: P.lon }, { tueren: [...Object.entries(C.stationen).filter(([x]) => x !== k).map(([x, q]) => [q.name, () => ortFoto(stadt, x)]), ...Object.entries(STAEDTE).filter(([x]) => x !== stadt).map(([x, q]) => [q.name, () => ortFoto(x)]), ...Object.values(FOTOORTE).map(q => [q.name, () => region(q)])] }); };
  /* Die acht Orte der Region hängen zusammen: Von jedem führt ein Tipp zum nächsten */
  let regionLauf = null; const region = o => { if (regionLauf && regionLauf.n === o.name) return regionLauf.p; const p = regionZeig(o).catch(() => false).finally(() => { regionLauf = null; }); regionLauf = { n: o.name, p }; return p; };   /* Gespräch und Befehl melden sich oft gleichzeitig: ein Aufruf genügt */
  const regionZeig = async o => { const [{ FOTOORTE, STAEDTE }, { zeigeStrasse }] = await Promise.all([import('../stadt/orte.js'), import('./strasse.js')]); return !!await zeigeStrasse(o, { tueren: [...Object.values(FOTOORTE).filter(x => x.name !== o.name).map(x => [x.name, () => region(x)]), ...Object.entries(STAEDTE).map(([k, x]) => [x.name, () => (OS.raum && OS.raum.dive ? OS.raum.dive({ type: 'earth', action: 'fly', ort: x.name }) : ortFoto(k))]), ['Auf der Karte', s => { s.zu(true); OS.schauziel = { name: o.name, lat: o.lat, lon: o.lon }; location.hash.startsWith('#/karte') ? bus.emit('fahrziel') : go('#/karte'); }]] }); };
  OS.region = region;
  /* Von oben: das vermessene 3D-Modell der Schweiz. Braucht den Grafikkontext des Raums, darum zuerst nach Hause */
  OS.fliege = async (o, tueren = [], runde = [], sonst = null) => { const { fliege, flugGeht } = await import('./flug.js'), { zeigeStrasse } = await import('./strasse.js'); if (!flugGeht(o)) return false; /* Antwortet das Modell nicht, kommen die echten Fotos dieses Ortes, erst dann eine Absage */ sonst ||= async () => { if (!await zeigeStrasse(o, { tueren }).catch(() => false)) reply('Das 3D-Modell der Schweiz antwortet gerade nicht. Versuch es in ein paar Minuten nochmals.'); }; return !!await fliege(o, { tueren: [['Echte Aufnahmen', async () => { if (!await zeigeStrasse(o, { tueren })) reply('Für diesen Ort gibt es keine freien Aufnahmen.'); }], ...tueren.slice(0, 6)], runde, sonst }); };
  OS.vonOben = async text => { const [{ IN_CH }, { stadtFuer, fotoOrt, STAEDTE }] = await Promise.all([import('../stadt/schweizdaten.js'), import('../stadt/orte.js')]), z = stadtFuer(text), f = fotoOrt(text); let o = f || (z && { ...STAEDTE[z.stadt].stationen[z.station], name: STAEDTE[z.stadt].stationen[z.station].name === 'Zentrum' ? STAEDTE[z.stadt].name : STAEDTE[z.stadt].stationen[z.station].name }); if (!o) { const n = (/(?:über|von|nach|wie sieht|zeig(?: mir)?)\s+((?:\p{Lu}[\p{L}.'-]+\s?){1,3})/u.exec(text) || [])[1]; if (n) o = await import('./views/karte.js').then(m => m.findeOrt(n.trim())).catch(() => null); } return o && IN_CH(o.lat, o.lon) ? o : null; };
  OS.stadtStatt = async c => { const { stadtBefehl, fotoOrt, STAEDTE, RUNDFLUG } = await import('../stadt/orte.js'), z = stadtBefehl(c); if (!z && c && c.action === 'fly') { const o = fotoOrt(c.ort); if (o && (await OS.fliege(o, [], [], () => region(o)) || await region(o))) return true; }
    if (z) { const C = STAEDTE[z.stadt], P = C.stationen[z.station || C.start], o = { name: P.name === 'Zentrum' ? C.name : P.name, text: P.text, lat: P.lat, lon: P.lon }; if (c.action === 'rundgang' && await OS.fliege({ ...o, name: C.name }, [], RUNDFLUG.map(k => STAEDTE.bern.stationen[k]), () => ortFoto(z.stadt))) return true; if (!['strasse', 'nearby', 'rundgang'].includes(c.action) && await OS.fliege(o, [], [], () => ortFoto(z.stadt, z.station))) return true; if (await ortFoto(z.stadt, z.station)) return true; }
    if (c && c.nur) return false; if (c && c.action === 'fly' && c.ort && !z && !/^(?:die )?(?:erde|welt|europa|alpen|asien|afrika|amerika)$/i.test(c.ort.trim())) { OS.fahrziel = null; folgte = c.ort; folgteAm = Date.now(); const y = await import('./views/karte.js').then(m => m.findeOrt(c.ort)).catch(() => null); if (y) { OS.schauziel = y; location.hash.startsWith('#/karte') ? bus.emit('fahrziel') : go('#/karte'); } else go('#/karte/' + encodeURIComponent(c.ort)); return true; } return false; };
  OS.fuehre = async c => { if (c.art === 'daten') { OS.store.set({ daten: c.wert }); return reply({ spar: 'Ich spare Daten: gröbere Ansichten, keine grossen Modelle im Hintergrund.', normal: 'Wieder normal.', voll: 'Volle Qualität. Ein Flug kostet dann beim ersten Blick rund vierzig Megabyte.' }[c.wert]); } if (c.art === 'weltreise' && !OS.resources.allowed3d()) return lageErzaehlt(); if (c.art === 'strasse' && OS.blickort) { const o = OS.blickort(); if (o) { const { zeigeStrasse } = await import('./strasse.js'); if (await zeigeStrasse(o)) return true; return OS.reply('Für diesen Ort gibt es keine freien Aufnahmen.'); } } if (c.art === 'strasse') return ortFoto('bern'); if (c.art === 'rundgang' || c.art === 'weltreise') { const b = { type: 'earth', action: c.art }; if (await OS.stadtStatt(b)) return; if (OS.earth) return OS.earth.command(b); if (OS.raum) return OS.raum.dive(b); OS.earthQueue = b; return go('#/welt/erde'); } if (c.art === 'weg') { go(c.weg); return; } if (c.art === 'fahren') return act({ type: 'fahren', ziel: c.ziel }); if (c.art === 'bauen') return act({ type: 'forge', wish: c.wunsch }); if (c.art === 'sendung') return act({ type: 'sendung' }); if (c.art === 'tag' && !OS.raum) return go('#/tag'); if (c.art === 'ort' && !OS.raum) return void zumRaum(c.ort); const R = await zumRaum(); if (!R) return; if (c.art === 'ort') return R.follow(c.ort); if (c.art === 'ziel') return R.visit(c.ziel); if (c.art === 'tag') return R.tag('morgen'); if (c.art === 'reise') return R.reise(); if (c.art === 'zentrum') return R.zentrum(); if (c.art === 'firmen') return R.unternehmen(); if (c.art === 'blick') return R.look(c.was); if (c.art === 'zeitreise') return R.himmelszeit(c.datum || Date.now() + 864e5 * 365); if (c.art === 'sparen') return R.save(c.betrag); };
  bus.on('vorhaben:fertig', v => { const b = String(v.bericht || ''), sag = () => { if (location.hash === '#/agenten') return; if (!bus.ruhe() || ai.busy()) return setTimeout(sag, 900); reply(v.status === 'pause' ? b.slice(0, 300) : `«${v.ziel}» ist fertig. ${b.split('\n').filter(Boolean).slice(0, 2).join(' ').slice(0, 260)}`, { text: 'Ergebnis ansehen', run: () => go('#/agenten') }); }; sag(); });
  bus.on('evolution:fertig', e => { const sag = () => { if (location.hash === '#/evolution') return; if (!bus.ruhe() || ai.busy()) return setTimeout(sag, 900); reply(e.stand === 'wartet' ? `Das könnte ich jetzt: ${e.wunsch.replace(/[.!]$/, '')}. ${e.proben.filter(p => p.ok).length} von ${e.proben.length} Proben haben geklappt. Soll ich es einschalten? Das machst du mit einem Tipp.` : e.stand === 'programm' ? 'Das braucht richtige Programmierung, das schalte ich mir nicht selbst ein. Was es dafür schon frei gibt, habe ich dir zusammengestellt.' : 'Daraus ist nichts geworden. Warum, steht unter Evolution.', { text: 'Ansehen', run: () => go('#/evolution') }); }; sag(); });
  bus.on('recherche:fertig', a => { const t = (a.ergebnis || '').split(/(?<=[.!?])\s+/), sag = () => (bus.ruhe() && !ai.busy() ? reply(a.ergebnis ? `Zu «${a.titel}»: ${t.slice(0, 3).join(' ')}` : `Die Recherche «${a.titel}» ist gescheitert. Soll ich es nochmals versuchen?`, a.ergebnis ? { text: 'Ganz lesen', run: () => go('#/verbindung') } : null) : setTimeout(sag, 900)); sag(); });
  bus.on('ai:szene', c => scene(c));
  bus.on('wache:meldet', w => { feedback.haptic('warn'); toast(w.neu, 7000); });

  /* Wetter hier: sofort aus den vorhandenen Daten, ohne Sprachmodell */
  async function wetterHier(said = 'Wie ist das Wetter?') { bus.emit('ai:message', { role: 'user', content: said, local: true }); if (OS.raum) OS.raum.follow('wetter'); let w = wx; try { w = await OS.weather.get(); } catch (e) {} if (!w || !w.jetzt) return reply('Ich habe gerade keine Wetterdaten, Boss.'); const d = (w.tage || [])[0]; reply(`${Math.round(w.jetzt.temp)} Grad, ${w.jetzt.wetter}.${d && d.max != null ? ` Heute bis ${Math.round(d.max)} Grad${d.regen_prozent > 40 ? `, Regenrisiko ${d.regen_prozent} Prozent` : ''}.` : ''}${await warnung()}`); }
  /* Amtliche Warnungen von MeteoSchweiz für den Ort, um den es geht */
  async function warnung() { if (!OS.konto || !OS.konto.an()) return ''; const p = (OS.geraet && OS.geraet.wo && OS.geraet.wo()) || store.read('zuhause') || { lat: 46.948, lon: 7.4474 }; try { const r = await OS.konto.tu('lage', { orte: [{ name: '', lat: +p.lat.toFixed(3), lon: +p.lon.toFixed(3) }] }, 9000), w = (r.warnungen || [])[0]; return w ? ` Amtliche Warnung: ${w.was}, Stufe ${w.stufe} von 5, bis ${new Date(w.bis).toLocaleString('de-CH', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' })}.` : ''; } catch (e) { return ''; } }
  OS.wetterHier = wetterHier;

  /* ---------- Absichten, die JARVIS selbst erledigt (mind/intents.js) ---------- */
  const imRaum = () => /^#\/raum(?:\/|$)/.test(location.hash), FLACH = { tag: '#/tag', wetter: '#/wetter', geld: '#/finanzen', arbeit: '#/welt/nexora' }, zumRaum = async place => { if (!OS.raum && FLACH[place]) { go(FLACH[place]); return null; } if (OS.raum) { if (place) await OS.raum.travel(place); return OS.raum; } if (place) OS.nextPlace = place; if (!imRaum()) go('#/raum'); for (let i = 0; i < 150 && !OS.raum; i++) await new Promise(r => setTimeout(r, 80)); return OS.raum; }; OS.zumRaum = zumRaum;
  const home = () => !location.hash || location.hash === '#/' || location.hash === '#';
  const when = um => new Date(um).toLocaleString('de-CH', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  function reply(text, action) { bus.emit('ai:message', { role: 'assistant', content: text, local: true, action }); }
  OS.reply = reply;
  async function act(it, said) {
    const echo = () => { bus.emit('ai:message', { role: 'user', content: said, local: true }); };
    if (it.type === 'wetter') return wetterHier(said);
    if (it.type === 'ort') { voice.resume(); return zumRaum(it.ort); }
    if (it.type === 'halt') return OS.control.stop();
    if (it.type === 'release') { OS.control.release(); return reply('Ich bin wieder da, Boss.'); }
    if (it.type === 'stop') { voice.talking() ? voice.dialog(false) : voice.stopSpeaking(); return; }
    if (it.type === 'dialog') return voice.dialog(true);
    if (it.type === 'go') { go(it.to); return voice.resume(); }
    if (it.type === 'sendung') { voice.unlock && voice.unlock(); if (!imRaum()) { OS.nextSendung = true; return go('#/raum'); } for (let i = 0; i < 60 && !OS.raum; i++) await new Promise(r => setTimeout(r, 80)); return OS.raum && OS.raum.sendung(); }
    if (it.type === 'fahren') { const z = it.ziel && it.ziel.trim(); if (z && !/^(?:nach )?(?:hause|heim|arbeit)$/i.test(z)) OS.fahrziel = z.replace(/^./, c => c.toUpperCase()); if (it.suche) OS.fahrziel = it.suche.replace(/^./, c => c.toUpperCase()); if (!it.ziel && !it.suche && location.hash !== '#/karte') { go('#/fahren'); return; } if (location.hash === '#/karte') bus.emit('fahrziel'); else go('#/karte'); return; }
    if (it.type === 'briefing') { OS.readBriefing = voice.talking() || store.settings().speakReplies; if (location.hash === '#/welt/alltag') bus.emit('briefing:start'); else go('#/welt/alltag'); return; }
    if (it.type === 'research') { OS.researchTopic = it.thema; if (location.hash === '#/welt/intelligenz') bus.emit('research', it.thema); else go('#/welt/intelligenz'); return voice.resume(); }
    if (it.type === 'task') { if (!OS.tasks) return reply('Die Aufgaben sind gerade nicht verfügbar.'); echo(); const t = OS.tasks.add(it.text, it.um); return reply(it.um ? `Notiert: ${it.text}, ${when(it.um)}. Ich melde mich, solange JARVIS geöffnet ist.` : `Notiert: ${it.text}.`, { text: 'Rückgängig', run: () => { OS.tasks.remove(t.id); toast('Entfernt'); } }); }
    if (it.type === 'remember') { if (!OS.memory) return reply('Das Gedächtnis ist gerade nicht verfügbar.'); echo(); const r = OS.memory.save(it.text); if (r.widerspruch) return OS.nachfrage(r.widerspruch); if (r.ersetzt) return reply(`Gemerkt. Das Bisherige gilt nicht mehr: «${r.ersetzt}»`, { text: 'Ansehen', run: () => go('#/gedaechtnis') });
      if (r.ok) return reply('Gemerkt.', { text: 'Ansehen', run: () => go('#/gedaechtnis') });
      if (r.grund === 'geheim') return reply('Das speichere ich nicht, Boss. Passwörter, PINs, Karten- und Kontonummern gehören in einen Passwortmanager.');
      return reply('Dafür brauche ich deine Zustimmung. Alles bleibt auf diesem Gerät. Passende Notizen gebe ich mit deiner Frage an das Sprachmodell weiter.', { text: 'Zustimmen und merken', run: () => { store.set({ memoryConsent: true }); OS.memory.save(it.text); reply('Danke, Boss. Gemerkt.'); } }); }
    if (it.type === 'forge') { if (!OS.forge) return reply('Die Schmiede ist gerade nicht verfügbar.'); OS.forgeWish = it.wish; if (location.hash === '#/welt/projekte') bus.emit('forge:wish', it.wish); else go('#/welt/projekte'); return voice.resume(); }
  }

  /* ---------- Not-Aus: überall sichtbar, bis der Boss freigibt ---------- */
  const bar = h('div', { class: 'haltbar', role: 'alert', hidden: true }, h('span', { text: 'Not-Aus aktiv. JARVIS sendet und hört nichts.' }), h('button', { type: 'button', text: 'Freigeben', onclick: () => OS.control.release() })); document.body.append(bar);
  const halt = on => { bar.hidden = !on; on ? document.body.dataset.halt = '' : delete document.body.dataset.halt; }; halt(OS.control.stopped()); bus.on('not-aus', on => { halt(on); feedback.haptic('warn'); });
  bus.on('freigabe', a => toast(`${a.title}: ${a.detail.slice(0, 60)}`, 9000, { text: 'Freigeben', run: async () => { const r = await OS.control.answer(a.id, true).catch(e => ({ hinweis: e.message })); toast(r && r.status === 'LIVE' ? 'Erledigt, Boss.' : r && r.hinweis || 'Nicht ausgeführt'); } }));

  /* ---------- Wecker: fällige Erinnerungen und abgelaufene Timer, solange JARVIS offen ist ---------- */
  function ring(title, sub) { feedback.haptic('warn'); feedback.sound('warn'); if (!voice.listening()) voice.speak(title); unfold(null, sh => sh.append(h('p', { class: 'eyebrow', text: sub }), h('h2', { text: title })), { label: title, bus, feedback }); }
  setInterval(() => {
    if (OS.tasks) OS.tasks.due().forEach(t => ring(t.text, 'Erinnerung'));
    if (OS.forge) OS.forge.list().forEach(m => m.plan.bloecke.forEach(b => { const e = b.typ === 'timer' && m.werte[b.id]; if (e && e <= Date.now()) { OS.forge.set(m.id, b, 0); bus.emit('timer:done', m.id); ring(b.label || m.plan.titel, 'Timer abgelaufen'); } }));
  }, 1000);

  /* ---------- Navigation mit Richtung ---------- */
  function go(hash) { if (hash.startsWith('../')) { location.href = hash; return; } document.documentElement.dataset.dir = hash === '#/' ? 'back' : 'forward'; if (location.hash === hash) return; location.hash = hash; }
  OS.go = go; createRede({ bus, voice, go });
  edgeBack(() => { if (document.body.dataset.layer || leiste.offen()) return; if (home()) return leiste.zeig(); if (location.hash && location.hash !== '#/') { document.documentElement.dataset.dir = 'back'; history.back(); } });
  addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== input && !e.metaKey && !e.ctrlKey) { e.preventDefault(); input.focus(); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); suche(); }
  });

  /* ---------- Orte: Die Kamera steigt auf und zeigt den ganzen Raum ---------- */
  const togglePortal = () => leiste.um(), closePortal = () => {}; const suche = () => import('./suche.js').then(m => m.oeffneSuche()); OS.suche = suche;
  const leiste = createLeiste({ bus, store, feedback, go, suche }); OS.leiste = leiste; OS.openPortal = () => leiste.zeig(); OS.closePortal = closePortal; OS.portalOpen = () => leiste.offen();
  createWelle({ bus, canvas: $('#welle'), still: reduced });
  OS.takePlace = () => { const p = OS.nextPlace; OS.nextPlace = null; return p; };
  /* Ein Tipp beginnt das Gespräch. Spricht JARVIS, unterbricht ein Tipp ihn; hört er zu, beendet ein Tipp das Gespräch. */
  OS.listen = () => { feedback.both('light', 'listen'); if (voice.talking()) return voice.speaking() ? voice.interrupt() : voice.dialog(false); if (voice.ohrFrage()) return ohrFrage(); voice.dialog(true); };
  /* Er sprach Kurmancî, und das eigene Gehör fehlt noch: einmal anbieten, nie von selbst laden */
  bus.on('voice:kurdisch', () => { if (store.read('ku-gefragt')) return; store.write('ku-gefragt', 1); unfold(null, sh => sh.append(h('h2', { text: 'Du sprichst Kurmancî.' }), h('p', { text: 'Charon hört Kurdisch schlecht. Mein eigenes Gehör ist dafür angelernt und rechnet auf deinem Gerät. Einmal 442 MB laden, am besten im WLAN. Danach wechsle ich von selbst: Kurmancî höre ich selbst, Deutsch hört Charon.' }), h('div', { class: 'actions' }, h('button', { class: 'liquid-btn primary', type: 'button', text: 'Laden', onclick: e => { e.currentTarget.closest('.sheet').querySelector('.actions:last-child button').click(); toast('Ich lade mein Gehör. Du kannst weiterreden.', 6000); voice.ladeOhr().then(ok => toast(ok ? 'Bereit. Sprich einfach Kurmancî.' : 'Das Laden ging nicht. Versuch es im WLAN nochmals.', 7000)); } }))), { label: 'Kurmancî', bus, feedback }); });
  /* Einmal, vor dem ersten Zuhören: Wohin die Aufnahme geht, entscheidet der Boss */
  function ohrFrage() { const wahl = (v, t, u, erst) => h('button', { class: 'ohrwahl' + (erst ? ' erst' : ''), type: 'button', onclick: e => { store.set({ ohr: v }); store.write('live-gefragt', 1); voice.unlock(); e.currentTarget.closest('.sheet').querySelector('.actions:last-child button').click(); setTimeout(() => voice.dialog(true), 60); } }, h('b', { text: t }), h('span', { text: u }));
    store.write('live-gefragt', 1); unfold(null, sh => sh.append(h('h2', { text: 'Wie soll ich dir zuhören?' }), h('p', { text: 'Nach einem Tipp höre ich zu, bis du nochmals tippst.' }), wahl('live', 'In Echtzeit, mit Charon', 'Ein echtes Gespräch: Antwort nach rund einer Sekunde, einfach dazwischenreden. Dafür geht deine Stimme an Google, nur während des Gesprächs und nur, wenn jemand spricht. Vertrauliche Antworten spricht das iPhone selbst. Nach gut einer Minute Stille döse ich, bis du wieder sprichst, höchstens dreissig Minuten.', true), wahl('lokal', 'Auf deinem iPhone', 'Deine Stimme verlässt das Gerät nie, nur meine Antworten spricht Charon. Einmal 442 MB laden, am besten im WLAN.'), wahl('jarvis', 'Über deinen Server', 'Stärker bei Schweizerdeutsch. Deine Sätze gehen an Google. Für die Schweiz sichert Google zu, sie nicht zur Verbesserung seiner Modelle zu nutzen.'), wahl('geraet', 'Mit Apple', 'Sofort bereit, nur Hochdeutsch.'), h('p', { class: 'muted', text: 'Ändern kannst du das unter Einstellungen, Stimme.' })), { label: 'Wie soll ich zuhören', bus, feedback }); }
  /* Sagt der Boss nach dem Antippen nichts, meldet sich JARVIS selbst mit dem Wichtigsten. Höchstens alle drei Stunden. */
  bus.on('voice:still', n => { if (n !== 1 || Date.now() - (store.read('gemeldet') || 0) < 108e5) return; const l = OS.lage(); if (!l.length) return; store.write('gemeldet', Date.now()); reply(l.slice(0, 2).map(x => x.text).join(' ')); });
  bus.on('voice:bereit', on => { on ? document.body.dataset.bereit = '' : delete document.body.dataset.bereit; });
  bus.on('voice:dialog', on => { on ? document.body.dataset.dialog = '' : delete document.body.dataset.dialog; mic.setAttribute('aria-label', on ? 'Gespräch beenden' : 'Sprechen'); });
  bus.on('route:swap', () => { const t = $('#toast'); if (t && t.querySelector('button')) t.hidden = true; });   /* Rückgängig gilt nur auf der Seite, auf der es entstand */
  bus.on('route:swap', () => { if (OS.afterSwap) { const f = OS.afterSwap; OS.afterSwap = null; f(); } });
}
