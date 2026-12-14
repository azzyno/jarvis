/* LIQUID GLASS ENGINE
   – Glasebenen entfalten sich aus dem berührten Objekt (FLIP mit Web Animations) und falten sich dorthin zurück
   – Glanz folgt Finger/Zeiger; beim Berühren entsteht ein Lichtpunkt
   – Wischgesten: nach unten schliessen, vom linken Rand zurück
   Alles CSS/Compositor – kein WebGL. Bei reduzierter Bewegung: sofortige Wechsel. */
import { h } from './dom.js';

const reduced = () => document.body.dataset.motion === 'reduziert' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPRING = 'cubic-bezier(.2, 1.1, .32, 1)', GLIDE = 'cubic-bezier(.16, 1, .3, 1)';

/* Glanz und Druckpunkt */
export function initLight() {
  let raf = 0, last = null;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    last = e; if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; const el = last.target.closest && last.target.closest('.glass, .pill, .orb-item, .liquid-btn, .sheet, .capsule');
      if (!el) return; const r = el.getBoundingClientRect();
      el.style.setProperty('--sheen-x', ((last.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      el.style.setProperty('--sheen-y', ((last.clientY - r.top) / r.height * 100).toFixed(1) + '%'); });
  }, { passive: true });
  addEventListener('pointerdown', e => {
    const el = e.target.closest && e.target.closest('.glass, .pill, .orb-item, .liquid-btn, .capsule');
    if (!el) return; const r = el.getBoundingClientRect();
    el.style.setProperty('--px', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
    el.style.setProperty('--py', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    el.classList.add('pressed'); const off = () => { el.classList.remove('pressed'); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); };
    addEventListener('pointerup', off); addEventListener('pointercancel', off);
  }, { passive: true });
}

/* Wischen nach unten auf einem Element → onClose; nur wenn der Inhalt oben ist */
export function swipeDown(el, onClose) {
  let y0 = null, dy = 0;
  el.addEventListener('touchstart', e => { if (el.scrollTop > 2) return; y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
  el.addEventListener('touchmove', e => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 4) el.style.transform = `translateY(${dy * .6}px) scale(${1 - dy / 3000})`; }, { passive: true });
  el.addEventListener('touchend', () => { if (y0 == null) return; y0 = null; if (dy > 90) onClose(); else el.style.transform = ''; });
}

let layerDepth = 0;
const setLayer = (on, name) => { layerDepth = Math.max(0, layerDepth + (on ? 1 : -1)); if (layerDepth) document.body.dataset.layer = name || 'sheet'; else delete document.body.dataset.layer; };

/**
 * Glasebene aus einem Objekt entfalten.
 * origin: Element, aus dem die Ebene wächst · build(sheet): füllt den Inhalt · Rückgabe: { close }
 */
export function unfold(origin, build, { label = 'Details', bus, feedback } = {}) {
  const layer = h('div', { class: 'layer', role: 'dialog', 'aria-modal': 'true', 'aria-label': label });
  const bg = h('div', { class: 'layer-bg' });
  const sheet = h('section', { class: 'sheet glass', tabindex: '-1' }, h('div', { class: 'grab', 'aria-hidden': 'true' }));
  layer.append(bg, sheet); build(sheet);
  sheet.append(h('div', { class: 'actions', style: { marginTop: '14px' } }, h('button', { class: 'liquid-btn', type: 'button', text: 'Schliessen', onclick: () => close() })));
  document.body.append(layer); setLayer(true, 'sheet'); bus && bus.emit('entity:hold', true);
  feedback && feedback.both('light', 'open');
  const from = origin && origin.isConnected ? origin.getBoundingClientRect() : null, to = sheet.getBoundingClientRect();
  const kids = [...sheet.children];
  if (!reduced() && from) {
    const sx = from.width / to.width, sy = from.height / to.height, dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height / 2 - (to.top + to.height / 2);
    sheet.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, borderRadius: '999px', opacity: .4, filter: 'blur(6px)' }, { transform: 'none', borderRadius: '40px', opacity: 1, filter: 'blur(0)' }], { duration: 620, easing: SPRING });
    kids.forEach((k, i) => k.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 160 + i * 40, easing: GLIDE, fill: 'backwards' }));
  }
  sheet.focus({ preventScroll: true });
  let closed = false;
  function close() {
    if (closed) return; closed = true;
    removeEventListener('keydown', onKey); feedback && feedback.sound('close');
    const done = () => { layer.remove(); setLayer(false); bus && bus.emit('entity:hold', false); origin && origin.isConnected && origin.focus && origin.focus({ preventScroll: true }); };
    if (reduced()) return done();
    const fr = origin && origin.isConnected ? origin.getBoundingClientRect() : null, tr = sheet.getBoundingClientRect();
    const end = fr ? `translate(${fr.left + fr.width / 2 - (tr.left + tr.width / 2)}px, ${fr.top + fr.height / 2 - (tr.top + tr.height / 2)}px) scale(${fr.width / tr.width}, ${fr.height / tr.height})` : 'translateY(40px) scale(.9)';
    let fin = false; const once = () => { if (!fin) { fin = true; done(); } };
    sheet.animate([{ transform: sheet.style.transform || 'none', opacity: 1 }, { transform: end, borderRadius: '999px', opacity: 0, filter: 'blur(6px)' }], { duration: 340, easing: GLIDE, fill: 'forwards' }).onfinish = once;
    setTimeout(once, 700);   /* falls die Animation unterbrochen wird (App-Wechsel, Übergang): Ebene trotzdem sicher entfernen */
  }
  const onKey = e => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', onKey);
  bg.addEventListener('click', close);
  swipeDown(sheet, close);
  return { close, sheet };
}

/* Aufklappbarer Glasabschnitt */
export function fold(title, sub, build, open = false) {
  const inner = h('div', { class: 'fold-inner' });
  const sec = h('section', { class: 'fold glass', 'aria-expanded': String(open) },
    h('button', { type: 'button', 'aria-expanded': String(open), onclick: e => { const o = sec.getAttribute('aria-expanded') !== 'true'; sec.setAttribute('aria-expanded', String(o)); e.currentTarget.setAttribute('aria-expanded', String(o)); } },
      h('span', {}, title, sub && h('small', { text: sub }))),
    h('div', { class: 'fold-body' }, inner));
  build(inner);
  return sec;
}

/* Kantenwisch vom linken Rand: zurück (wie in nativen iOS-Apps, auch im Vollbildmodus) */
export function edgeBack(onBack) {
  let x0 = null, y0 = 0;
  addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX < 22 ? t.clientX : null; y0 = t.clientY; }, { passive: true });
  addEventListener('touchend', e => { if (x0 == null) return; const t = e.changedTouches[0]; if (t.clientX - x0 > 80 && Math.abs(t.clientY - y0) < 60) onBack(); x0 = null; }, { passive: true });
}

/* Wischen nach oben auf einem Bereich → Aktion (z. B. Portal öffnen) */
export function swipeUp(el, action) {
  let y0 = null, x0 = 0;
  el.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', e => { if (y0 == null) return; const t = e.changedTouches[0]; if (y0 - t.clientY > 70 && Math.abs(t.clientX - x0) < 60) action(); y0 = null; }, { passive: true });
}
