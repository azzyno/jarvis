/* Shell: Befehlskapsel, Portal zu den Welten, Kopfzeile, Umgebungslicht, Tastatur, Gesten, Sprachbefehle, Startsequenz. */
import { h, toast, fmtTime } from './dom.js';
import { unfold, swipeDown, edgeBack, initLight } from './liquid.js';
import { WORLDS } from './worlds-data.js';
import { ambience, hints as hintsFor } from '../services/context.js';
import { parseCommand } from '../services/voice.js';
import { OS } from '../os.js';

const $ = s => document.querySelector(s);
const reduced = () => document.body.dataset.motion === 'reduziert' || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initShell() {
  const { bus, store, voice, feedback, ai } = OS;
  initLight();
  const input = $('#cmd'), send = $('#sendBtn'), mic = $('#micBtn'), form = $('#capsule'), portalBtn = $('#portalBtn');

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
  bus.on('weather', w => { wx = w; applyAmbience(); drawWx(); bus.emit('hints'); });
  OS.hints = () => hintsFor(new Date(), wx, { offline: !navigator.onLine, chatDown: OS.presence.facts().chatDown, safeMode: OS.guard.safe });
  const net = () => { document.body.dataset.net = navigator.onLine ? 'online' : 'offline'; bus.emit('hints'); };
  addEventListener('online', net); addEventListener('offline', net); net();

  /* ---------- Kopfzeile ---------- */
  const chipTime = $('#chipTime'), chipWx = $('#chipWx');
  const clock = () => { chipTime.textContent = fmtTime(); }; clock(); setInterval(clock, 15000);
  function drawWx() {
    if (!wx || !wx.jetzt) { chipWx.textContent = 'Wetter offline'; chipWx.dataset.status = 'OFFLINE'; return; }
    chipWx.textContent = `${Math.round(wx.jetzt.temp)}° ${wx.jetzt.wetter || ''}`.trim(); chipWx.dataset.status = wx._status;
  }
  chipWx.addEventListener('click', () => openWeather(chipWx));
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

  /* ---------- Tastatur (iPhone): Kapsel bleibt über der Bildschirmtastatur ---------- */
  if (globalThis.visualViewport) {
    const vv = visualViewport, upd = () => { const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop); document.documentElement.style.setProperty('--kb', (kb > 60 ? kb : 0) + 'px'); };
    vv.addEventListener('resize', upd); vv.addEventListener('scroll', upd);
  }

  /* ---------- Kapsel: Eingabe, Senden, Stimme ---------- */
  const syncBtns = () => { const has = !!input.value.trim(); send.hidden = !has; mic.hidden = has && voice.canListen; if (!voice.canListen) mic.hidden = true; };
  syncBtns();
  input.addEventListener('input', syncBtns);
  input.addEventListener('focus', () => bus.emit('input:focus', true));
  input.addEventListener('blur', () => bus.emit('input:focus', false));
  form.addEventListener('submit', e => { e.preventDefault(); const t = input.value; input.value = ''; syncBtns(); handle(t, 'text'); });
  mic.addEventListener('click', () => { feedback.both('light', 'listen'); if (location.hash && location.hash !== '#/') go('#/'); voice.listen(); });
  bus.on('voice:listening', on => { mic.setAttribute('aria-pressed', String(on)); });
  bus.on('voice:final', t => handle(t, 'voice'));
  bus.on('voice:error', msg => { toast(msg); feedback.haptic('warn'); });

  async function handle(text, via) {
    text = String(text || '').trim(); if (!text) return;
    const c = parseCommand(text);
    if (c) {
      feedback.both('light', 'tap');
      if (c.type === 'back') return history.back();
      if (c.type === 'form') { store.set({ form: c.form }); bus.emit('form', c.form); toast('Erscheinungsform: ' + c.form[0].toUpperCase() + c.form.slice(1)); return; }
      if (c.type === 'earth') { closePortal(true); if (OS.earth) { OS.earth.command(c); return; } OS.earthQueue = c; return go('#/welt/erde'); }
      if (c.to === '#/portal') return openPortal();
      closePortal(true); return go(c.to);
    }
    if (location.hash && location.hash !== '#/' && location.hash !== '#') { go('#/'); await new Promise(r => { const off = bus.on('route', x => { if (x.name === 'home') { off(); r(); } }); }); }
    ai ? ai.send(text) : toast('Die KI-Schicht ist gerade nicht verfügbar.');
  }
  OS.handle = handle;

  /* ---------- Navigation mit Richtung ---------- */
  function go(hash) { document.documentElement.dataset.dir = hash === '#/' ? 'back' : 'forward'; if (location.hash === hash) return; location.hash = hash; }
  OS.go = go;
  edgeBack(() => { if (document.body.dataset.layer) return; if (location.hash && location.hash !== '#/') { document.documentElement.dataset.dir = 'back'; history.back(); } });
  addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== input && !e.metaKey && !e.ctrlKey) { e.preventDefault(); input.focus(); }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); togglePortal(); }
    if (e.key === 'Escape' && portalOpen) closePortal();
  });

  /* ---------- Portal: räumliche Übersicht aller Welten ---------- */
  const portal = $('#portal'); let portalOpen = false;
  portalBtn.addEventListener('click', () => togglePortal());
  function togglePortal() { portalOpen ? closePortal() : openPortal(); }
  function openPortal() {
    if (portalOpen) return; portalOpen = true;
    feedback.both('light', 'open');
    const here = (location.hash || '#/').replace('#', '') || '/';
    const sheet = h('section', { class: 'portal-sheet glass enter', 'aria-label': 'Welten' },
      h('div', { class: 'grab', 'aria-hidden': 'true' }),
      h('div', { class: 'portal-head' }, h('h2', { text: 'Wohin, Boss?' }), h('small', { text: 'Sag es oder tippe' })),
      h('div', { class: 'worlds' },
        item({ id: '', name: 'Zentrale', c1: '#9fd8ff', c2: '#d4f0ff' }, here === '/' ? 'Du bist hier' : 'Zurück zu JARVIS', '#/', 'here'),
        WORLDS.map(w => item(w, here === '/welt/' + w.id ? 'Du bist hier' : w.ready ? 'Bereit · Test' : 'In Entwicklung', '#/welt/' + w.id))),
      h('div', { class: 'portal-sys' },
        h('button', { class: 'liquid-btn', type: 'button', text: 'System', onclick: () => pick('#/system') }),
        h('button', { class: 'liquid-btn', type: 'button', text: 'Einstellungen', onclick: () => pick('#/einstellungen') })));
    const bg = h('div', { class: 'portal-bg', onclick: () => closePortal() });
    portal.replaceChildren(bg, sheet); portal.hidden = false;
    document.body.dataset.layer = 'portal'; portalBtn.setAttribute('aria-expanded', 'true'); portalBtn.setAttribute('aria-label', 'Welten schliessen');
    bus.emit('entity:hold', true);
    history.pushState({ portal: 1 }, '');
    swipeDown(sheet, () => closePortal());
    sheet.querySelector('.orb-item') && sheet.querySelector('.orb-item').focus({ preventScroll: true });
  }
  function item(w, sub, hash, cls) {
    const ball = h('span', { class: 'glassball', 'aria-hidden': 'true', style: { '--c1': w.c1, '--c2': w.c2 } });
    return h('button', { class: 'orb-item ' + (cls || ''), type: 'button', 'data-world': w.id || 'zentrale', onclick: () => { ball.style.viewTransitionName = 'world-orb'; pick(hash); } },
      ball, h('span', {}, h('b', { text: w.name }), h('small', { text: sub })));
  }
  function pick(hash) { feedback.both('light', 'tap'); OS.afterSwap = () => closePortal(true, true); if (location.hash === hash || (hash === '#/' && (!location.hash || location.hash === '#/'))) { closePortal(); return; } go(hash); }
  function closePortal(instant = false, fromNav = false) {
    if (!portalOpen) return; portalOpen = false;
    portalBtn.setAttribute('aria-expanded', 'false'); portalBtn.setAttribute('aria-label', 'Welten öffnen');
    delete document.body.dataset.layer; bus.emit('entity:hold', false);
    const sheet = portal.querySelector('.portal-sheet');
    portal.querySelectorAll('[style*="view-transition-name"]').forEach(e => { if (!instant) e.style.viewTransitionName = ''; });
    const done = () => { portal.hidden = true; portal.replaceChildren(); };
    if (instant || reduced() || !sheet) done(); else { sheet.classList.remove('enter'); sheet.classList.add('leave'); feedback.sound('close'); setTimeout(done, 330); }
    if (!fromNav && history.state && history.state.portal) history.back();
  }
  addEventListener('popstate', e => { if (portalOpen && !OS.afterSwap && !(e.state && e.state.portal)) closePortal(false, true); });   /* Navigation aus dem Portal schliesst es im Übergang selbst */
  OS.openPortal = openPortal; OS.closePortal = closePortal; OS.portalOpen = () => portalOpen;
  bus.on('route:swap', () => { if (OS.afterSwap) { const f = OS.afterSwap; OS.afterSwap = null; f(); } });
}

/* ---------- Startsequenz: überspringbar, nie zweimal gleich, ohne Kamerafahrt ---------- */
export function planIntro(store) {
  const s = store.settings().intro || 'auto';
  if (s === 'aus' || reduced() || new URLSearchParams(location.search).has('nointro')) return { ms: 0, variant: 0, full: false };
  const log = store.read('intro') || { n: 0, last: 0 };
  const recent = Date.now() - log.last < 6 * 3600e3;
  const full = s === 'voll' || (s === 'auto' && !recent);
  store.write('intro', { n: log.n + 1, last: Date.now() });
  return { ms: full ? 3200 : 1300, variant: log.n % 3, full };
}
export function showIntro(plan, bus) {
  if (!plan.ms) return;
  const el = h('div', { class: 'intro', style: { '--dur': plan.ms / 1000 + 's' }, 'aria-label': 'JARVIS erwacht' });
  const n = plan.full ? 22 : 10;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + plan.variant, r = 38 + (i % 4) * 9;
    let sx = Math.cos(a) * r + 'vmin', sy = Math.sin(a) * r + 'vmin';
    if (plan.variant === 1) { sx = Math.cos(a * 2) * r * (1 + i / n) + 'vmin'; sy = Math.sin(a * 2) * r * (1 + i / n) + 'vmin'; }
    if (plan.variant === 2) { sx = (i / n - .5) * 80 + 'vmin'; sy = 50 + (i % 5) * 6 + 'vmin'; }
    el.append(h('i', { class: 'spark', style: { '--sx': sx, '--sy': sy, '--sd': (plan.ms / 1000) * (.45 + (i % 5) * .06) + 's', '--sdelay': (i % 6) * .05 + 's' } }));
  }
  if (plan.full) el.append(h('div', { class: 'word', text: 'JARVIS' }));
  const skip = h('button', { class: 'liquid-btn skip', type: 'button', text: 'Überspringen' });
  el.append(skip);
  let gone = false;
  const end = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => el.remove(), 460); };
  const doSkip = () => { bus.emit('intro:skip'); end(); };
  skip.addEventListener('click', e => { e.stopPropagation(); doSkip(); });
  el.addEventListener('click', doSkip);
  document.body.append(el);
  bus.on('intro:done', () => setTimeout(end, 150));
  setTimeout(end, plan.ms + 900);
}
