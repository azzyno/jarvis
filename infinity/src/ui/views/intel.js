/* Intelligenz: Weltlage und Recherche. Jede Meldung mit Quelle, Zeit und Link zum Original. */
import { h, badge } from '../dom.js';
import { OS } from '../../os.js';

const ago = z => { if (!z) return ''; const m = Math.round((Date.now() - Date.parse(z)) / 6e4); return !Number.isFinite(m) || m < 0 ? '' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : `vor ${Math.round(m / 1440)} Tg.`; };
export async function mount(root) {
  const { live, bus, log, voice } = OS; let run = 0, gone = false;
  const box = h('div', { class: 'news', 'aria-live': 'polite' }), meta = h('p', { class: 'muted small' }), inp = h('input', { class: 'field', type: 'search', id: 'topic', maxlength: '120', placeholder: 'Thema, Firma oder Land', 'aria-label': 'Recherche-Thema' });
  const item = (a, i) => { const ok = /^https?:\/\//.test(a.u || ''); return h(ok ? 'a' : 'div', { class: 'news-item', href: ok ? a.u : null, target: ok ? '_blank' : null, rel: ok ? 'noopener noreferrer' : null, style: { '--i': Math.min(i, 12) } }, h('b', { text: a.t }), h('small', { text: [a.s, ago(a.zeit)].filter(Boolean).join(' · ') })); };
  async function show(topic) {
    const my = ++run; inp.value = topic || ''; box.replaceChildren(...[0, 1, 2, 3].map(() => h('div', { class: 'news-item wait' }))); meta.textContent = topic ? `Ich suche zu «${topic}» …` : 'Ich hole die Weltlage …'; bus.emit('ai:tools', ['jarvis_news_search']);
    try { const d = topic ? await live.search(topic) : await live.news(); if (gone || my !== run) return; const l = (topic ? d.artikel : d.headlines).slice(0, 24), src = new Set(l.map(a => a.s).filter(Boolean));
      meta.replaceChildren(badge('LIVE'), ` ${l.length} Meldungen aus ${src.size} Quellen · Stand ${new Date(d.stand).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}`);
      box.replaceChildren(...(l.length ? l.map(item) : [h('p', { class: 'muted', text: 'Dazu habe ich nichts gefunden.' })]));
      if (topic && voice.talking() && l.length) voice.speak(`Die neuesten Meldungen zu ${topic}. ${l.slice(0, 3).map(a => a.t + (a.s ? ', ' + a.s : '')).join('. ')}.`); }
    catch (e) { log.warn('lage', e.message); if (gone || my !== run) return; meta.replaceChildren(badge('OFFLINE'), ' ' + e.message); box.replaceChildren(h('p', { class: 'muted', text: 'Die Nachrichten sind gerade nicht erreichbar.' }), h('button', { class: 'liquid-btn', type: 'button', text: 'Nochmals versuchen', onclick: () => show(topic) })); }
    finally { bus.emit('ai:state', 'idle'); }
  }
  const chips = ['Weltlage', 'Kurdistan', 'Schweiz', 'Künstliche Intelligenz', 'Börse'].map(t => h('button', { class: 'pill', type: 'button', text: t, onclick: () => show(t === 'Weltlage' ? '' : t) }));
  root.append(h('section', { class: 'space wide', 'aria-labelledby': 'wt' }, h('p', { class: 'eyebrow', text: 'Intelligenz' }), h('h1', { class: 'title', id: 'wt', text: 'Was ist los?' }),
    h('form', { class: 'inline big', role: 'search', onsubmit: e => { e.preventDefault(); show(inp.value.trim()); } }, inp, h('button', { class: 'liquid-btn primary', type: 'submit', text: 'Suchen' })), h('div', { class: 'suggest' }, chips), meta, box));
  const off = bus.on('research', show); const t = OS.researchTopic; OS.researchTopic = null; show(t);
  return { unmount() { gone = true; off(); } };
}
