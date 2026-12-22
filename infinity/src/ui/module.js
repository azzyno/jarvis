/* Modulkarte: zeichnet einen geprüften Bauplan aus der Schmiede. Nur Text und Zahlen, kein HTML aus Daten. */
import { h, toast } from './dom.js';
import { unfold } from './liquid.js';
import { parseExpr } from '../mind/expr.js';
import { OS } from '../os.js';

const NS = 'http://www.w3.org/2000/svg';
export const svg = (tag, a = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...kids); return e; };
export const fmt = (v, n = 2) => (v == null ? '–' : Number(v).toLocaleString('de-CH', { maximumFractionDigits: n }));
const unit = b => (b.einheit ? ' ' + b.einheit : '');
const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60), p = n => String(n).padStart(2, '0'); return m >= 60 ? `${Math.floor(m / 60)}:${p(m % 60)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };

export function sparkline(points, w = 120, hgt = 36) {
  const v = points.filter(Number.isFinite), s = svg('svg', { viewBox: `0 0 ${w} ${hgt}`, class: 'spark-line', 'aria-hidden': 'true', preserveAspectRatio: 'none' }); if (v.length < 2) return s;
  const lo = Math.min(...v), hi = Math.max(...v), d = v.map((y, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1) * w).toFixed(1)} ${(hgt - 3 - (y - lo) / (hi - lo || 1) * (hgt - 6)).toFixed(1)}`).join('');
  s.append(svg('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round' })); return s;
}

export function moduleCard(m, onChange = () => {}) {
  const { forge, feedback, bus } = OS, offs = [], paint = [];
  const refresh = () => paint.forEach(f => f());
  const set = (b, v) => { forge.set(m.id, b, v); refresh(); };
  const btn = (text, label, run, cls = '') => h('button', { class: 'b-btn ' + cls, type: 'button', 'aria-label': label, text, onclick: () => { feedback.both('light', 'tap'); run(); } });
  const label = b => b.label && b.label !== m.plan.titel && h('span', { class: 'b-label', text: b.label });

  const BLOCKS = {
    zaehler(b) {
      const val = h('b', { class: 'b-num' }), goal = h('small', { class: 'muted' }), arc = svg('circle', { cx: 40, cy: 40, r: 34, pathLength: 1, class: 'ring-on' });
      const ring = b.ziel ? svg('svg', { viewBox: '0 0 80 80', class: 'ring', 'aria-hidden': 'true' }, svg('circle', { cx: 40, cy: 40, r: 34, class: 'ring-bg' }), arc) : null;
      const step = d => { const v = +(forge.value(m, b) + d * b.schritt).toFixed(4), old = forge.value(m, b); set(b, v); if (b.ziel && old < b.ziel && v >= b.ziel) { feedback.both('medium', 'open'); toast(`Ziel erreicht: ${b.label && b.label !== 'Heute' ? b.label : m.plan.titel}`); } };
      paint.push(() => { const v = forge.value(m, b); val.textContent = fmt(v); goal.textContent = b.ziel ? `von ${fmt(b.ziel)}${unit(b)}` : unit(b).trim(); arc.style.strokeDasharray = `${Math.max(0, Math.min(1, b.ziel ? v / b.ziel : 0))} 2`; });
      return h('div', { class: 'b b-count' }, h('div', { class: 'b-dial' }, ring, h('div', {}, val, goal)), h('div', { class: 'b-side' }, label(b), h('div', { class: 'b-steps' }, btn('−', 'Weniger', () => step(-1)), btn('+', 'Mehr', () => step(1), 'main'))));
    },
    regler(b) {
      const out = h('output', { class: 'kvb' }), id = `${m.id}-${b.id}`;
      const r = h('input', { type: 'range', class: 'range', id, min: b.min, max: b.max, step: b.schritt, oninput: e => set(b, +e.target.value) }); r.value = forge.value(m, b);
      paint.push(() => { const v = forge.value(m, b); out.textContent = fmt(v) + unit(b); r.style.setProperty('--p', (v - b.min) / (b.max - b.min) * 100 + '%'); });
      return h('div', { class: 'b' }, h('div', { class: 'b-head' }, h('label', { for: id, text: b.label || b.id }), out), r);
    },
    formel(b) {
      const e = parseExpr(b.ausdruck), out = h('b', { class: 'b-num' });
      paint.push(() => { const v = e.run(forge.values(m)); out.textContent = v == null ? '–' : v.toLocaleString('de-CH', { minimumFractionDigits: b.einheit === 'CHF' ? 2 : 0, maximumFractionDigits: b.stellen }) + unit(b); });
      return h('div', { class: 'b b-result' }, label(b), out);
    },
    liste(b) {
      const ul = h('ul', { class: 'checks' }), inp = h('input', { class: 'field', type: 'text', maxlength: '80', placeholder: 'Eintrag hinzufügen', 'aria-label': 'Eintrag hinzufügen' });
      const items = () => m.werte[b.id] || b.eintraege.map(t => ({ t, ok: false }));
      const put = l => { forge.set(m.id, b, l); refresh(); };
      paint.push(() => ul.replaceChildren(...items().map((x, i) => h('li', {}, h('button', { class: 'check', type: 'button', role: 'checkbox', 'aria-checked': String(!!x.ok), onclick: () => { feedback.haptic('light'); put(items().map((y, j) => (j === i ? { ...y, ok: !y.ok } : y))); } }, h('i'), h('span', { text: x.t })), h('button', { class: 'x', type: 'button', 'aria-label': x.t + ' entfernen', text: '×', onclick: () => put(items().filter((_, j) => j !== i)) })))));
      return h('div', { class: 'b' }, label(b), ul, h('form', { class: 'inline', onsubmit: e => { e.preventDefault(); const t = inp.value.trim(); if (t) { put([...items(), { t, ok: false }].slice(0, 100)); inp.value = ''; } } }, inp, h('button', { class: 'b-btn', type: 'submit', 'aria-label': 'Hinzufügen', text: '+' })));
    },
    timer(b) {
      const out = h('b', { class: 'b-num' }), bar = h('i'), go = h('button', { class: 'liquid-btn primary', type: 'button', onclick: () => { feedback.both('light', 'tap'); set(b, m.werte[b.id] > Date.now() ? 0 : Date.now() + b.minuten * 60e3); } }), total = b.minuten * 60e3;
      const draw = () => { const e = m.werte[b.id], left = e > Date.now() ? e - Date.now() : 0; out.textContent = clock(left || total); bar.style.transform = `scaleX(${left ? left / total : 1})`; go.textContent = left ? 'Abbrechen' : 'Starten'; };
      paint.push(draw); const t = setInterval(draw, 500); offs.push(() => clearInterval(t));
      return h('div', { class: 'b b-timer' }, label(b), out, h('div', { class: 'bar' }, bar), go);
    },
    countdown(b) {
      const n = h('b', { class: 'b-num big' }), s = h('small', { class: 'muted' });
      paint.push(() => { const [y, mo, d] = b.datum.slice(0, 10).split('-').map(Number), a = new Date(); const days = Math.round((Date.UTC(y, mo - 1, d) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); n.textContent = days === 0 ? 'Heute' : String(Math.abs(days)); s.textContent = (days === 0 ? '' : Math.abs(days) === 1 ? (days > 0 ? 'Tag, ' : 'Tag her, ') : days > 0 ? 'Tage, ' : 'Tage her, ') + new Date(y, mo - 1, d).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }); });
      return h('div', { class: 'b b-result' }, label(b), n, s);
    },
    notiz(b) { const t = h('textarea', { class: 'field', rows: 3, maxlength: '2000', 'aria-label': b.label || 'Notiz', onchange: e => forge.set(m.id, b, e.target.value) }); t.value = m.werte[b.id] ?? b.text; return h('div', { class: 'b' }, label(b), t); },
    verlauf(b) {
      const box = h('div', { class: 'week', role: 'img' }), src = m.plan.bloecke.find(x => x.id === b.quelle);
      paint.push(() => { const s = forge.series(m, b.quelle), max = Math.max(src && src.ziel || 0, ...s.map(x => x.v), 1); box.setAttribute('aria-label', s.map(x => `${x.tag} ${fmt(x.v)}`).join(', ')); box.replaceChildren(...s.map((x, i) => h('div', { class: i === 6 ? 'today' : '' }, h('span', {}, h('i', { style: { height: x.v / max * 100 + '%' } })), h('small', { text: x.tag.replace('.', '') })))); });
      return h('div', { class: 'b' }, label(b), box);
    },
    wetter(b) {
      const n = h('b', { class: 'b-num' }), s = h('small', { class: 'muted', text: 'Lädt …' });
      (OS.weather ? OS.weather.get(b.ort ? { ort: b.ort } : {}) : Promise.reject(new Error('Dienst ausgefallen'))).then(w => { n.textContent = Math.round(w.jetzt.temp) + '°'; s.textContent = `${w.jetzt.wetter} · ${w._status} · ${w.quelle || 'Open-Meteo'}`; }).catch(e => { n.textContent = '–'; s.textContent = 'OFFLINE · ' + e.message; });
      return h('div', { class: 'b b-result' }, h('span', { class: 'b-label', text: b.label || 'Wetter ' + (b.ort || 'Bern') }), n, s);
    },
    kurs(b) {
      const n = h('b', { class: 'b-num' }), s = h('small', { class: 'muted', text: 'Lädt …' }), g = h('div');
      OS.live.quotes(b.symbol).then(d => { const k = d.kurse[0]; if (!k || k.kurs == null) throw new Error('kein Kurs'); n.textContent = `${fmt(k.kurs)} ${k.w}`; s.textContent = `${k.pct > 0 ? '+' : ''}${fmt(k.pct)} % · VERZÖGERT · Yahoo Finance`; g.append(sparkline((k.serie || []).map(p => p[1]), 260, 44)); }).catch(e => { n.textContent = '–'; s.textContent = 'OFFLINE · ' + e.message; });
      return h('div', { class: 'b b-result' }, h('span', { class: 'b-label', text: b.label || b.symbol }), n, s, g);
    },
  };

  const card = h('article', { class: 'mod glass', 'data-module': m.id, style: { '--accent': m.plan.farbe }, 'aria-label': m.plan.titel },
    h('header', {}, h('h3', { text: m.plan.titel }), h('button', { class: 'dots', type: 'button', 'aria-label': m.plan.titel + ' verwalten', text: '···', onclick: e => menu(e.currentTarget) })),
    h('div', { class: 'mod-body' }, m.plan.bloecke.map(b => BLOCKS[b.typ](b))));

  function menu(origin) {
    const s = unfold(origin, sh => {
      const inp = h('input', { class: 'field', type: 'text', maxlength: '300', placeholder: 'Ziel auf 10 erhöhen …', 'aria-label': 'Änderungswunsch' });
      const msg = h('p', { class: 'muted small', 'aria-live': 'polite' }), go = h('button', { class: 'liquid-btn primary', type: 'submit', text: 'Umbauen' });
      sh.append(h('p', { class: 'eyebrow', text: 'Modul' }), h('h2', { text: m.plan.titel }), h('p', { class: 'muted small', text: `Dein Wunsch: ${m.wunsch}. Gebaut ${m.quelle === 'Sprachmodell' ? 'mit dem Sprachmodell' : 'auf dem Gerät'}.` }),
        h('form', { class: 'inline', onsubmit: async e => { e.preventDefault(); if (!inp.value.trim()) return; go.disabled = true; msg.textContent = 'Ich baue um …'; try { await forge.change(m.id, inp.value); s.close(); onChange(); toast('Umgebaut'); } catch (x) { msg.textContent = 'Das hat nicht geklappt: ' + x.message; } go.disabled = false; } }, inp, go), msg,
        h('div', { class: 'actions', style: { justifyContent: 'flex-start' } },
          h('button', { class: 'liquid-btn', type: 'button', text: m.pin ? 'Von der Zentrale lösen' : 'An die Zentrale heften', onclick: () => { const p = forge.pin(m.id); s.close(); onChange(); toast(p ? 'Auf der Zentrale' : 'Gelöst'); } }),
          h('button', { class: 'liquid-btn', type: 'button', text: 'Löschen', onclick: () => { const undo = forge.remove(m.id); s.close(); onChange(); toast('Modul gelöscht', 6000, { text: 'Rückgängig', run: () => { undo(); onChange(); } }); } })));
    }, { label: m.plan.titel, bus, feedback });
  }
  offs.push(bus.on('timer:done', id => { if (id === m.id) refresh(); }));
  refresh();
  return { el: card, unmount() { offs.forEach(f => f()); } };
}

/** Gruppe von Modulen, die sich bei Änderungen selbst neu zeichnet */
export function moduleGrid(pick, { empty } = {}) {
  const box = h('div', { class: 'mods' }); let live = [];
  const draw = () => { live.forEach(c => c.unmount()); const list = OS.forge ? pick(OS.forge.list()) : []; live = list.map(m => moduleCard(m, draw)); box.replaceChildren(...(live.length ? live.map(c => c.el) : empty ? [empty()] : [])); };
  draw();
  return { el: box, draw, unmount() { live.forEach(c => c.unmount()); live = []; } };
}
