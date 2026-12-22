/* Immobilien: Tragbarkeit und Rendite. Gerechnet wird auf dem Gerät, nichts wird übertragen. */
import { h } from '../dom.js';
import { fmt } from '../module.js';
import { afford, rent } from '../../mind/property.js';
import { OS } from '../../os.js';

export async function mount(root) {
  const { store } = OS, v = { price: 900000, equity: 200000, pk: 50000, income: 150000, rate: 1.8, month: 2600, costs: 1, empty: 3, ...(store.read('immo') || {}) };
  const chf = n => 'CHF ' + fmt(Math.round(n), 0), pc = n => (Number.isFinite(n) ? fmt(n * 100, 1) : '–') + ' %', out = h('div', { 'aria-live': 'polite' }), yld = h('div', { 'aria-live': 'polite' });
  const slider = (k, label, min, max, step, f = chf) => { const val = h('b', { class: 'kvb', text: f(v[k]) }), i = h('input', { type: 'range', class: 'range', min, max, step, value: v[k], 'aria-label': label }); const p = () => i.style.setProperty('--p', (v[k] - min) / (max - min) * 100 + '%'); p();
    i.addEventListener('input', () => { v[k] = +i.value; val.textContent = f(v[k]); p(); draw(); store.write('immo', v); }); return h('label', { class: 'b' }, h('span', { class: 'b-head' }, h('span', { text: label }), val), i); };
  const line = (t, w, ok) => h('div', { class: 'row' }, h('div', {}, h('b', { text: t })), h('span', { class: 'fig' + (ok == null ? '' : ok ? ' good' : ' badv'), text: w }));
  function draw() {
    const a = afford(v), r = rent(v);
    out.replaceChildren(h('p', { class: 'verdict' + (a.all ? ' good' : ' badv'), text: a.all ? 'Tragbar.' : 'So nicht tragbar.' }), h('p', { class: 'muted small', text: `Mit deinen Angaben reicht es bis ${chf(a.max)}.` }),
      line('Kosten vom Einkommen, höchstens 33 %', pc(a.ratio), a.ok.ratio), line('Eigenmittel, mindestens 20 %', pc(v.equity / v.price), a.ok.equity), line('Davon ohne Pensionskasse, mindestens 10 %', pc((v.equity - Math.min(v.pk, v.equity)) / v.price), a.ok.hard),
      line('Hypothek', chf(a.mortgage)), line('Pro Monat zum echten Zins', chf(a.month)), line('Pro Monat in der Bankrechnung', chf(a.monthBank)));
    yld.replaceChildren(line('Bruttorendite', pc(r.gross)), line('Nettorendite vor Zins', pc(r.net)), line('Bleibt pro Monat nach Zins', chf(r.cash / 12), r.cash >= 0), line('Rendite auf Eigenmittel', pc(r.onEquity), r.cash >= 0));
  }
  draw(); const pct = n => fmt(n, 1) + ' %';
  root.append(h('section', { class: 'space wide', 'aria-labelledby': 'wt' }, h('p', { class: 'eyebrow', text: 'Immobilien' }), h('h1', { class: 'title', id: 'wt', text: 'Kannst du es tragen?' }),
    h('div', { class: 'duo' },
      h('section', { class: 'panel glass' }, h('div', { class: 'mod-body' }, slider('price', 'Kaufpreis', 200000, 3000000, 10000), slider('equity', 'Eigenmittel', 0, 1500000, 5000), slider('pk', 'davon Pensionskasse', 0, 500000, 5000), slider('income', 'Bruttoeinkommen im Jahr', 40000, 500000, 1000), slider('rate', 'Hypothekarzins', .5, 6, .1, pct))),
      h('section', { class: 'panel glass' }, out),
      h('section', { class: 'panel glass' }, h('h3', { text: 'Vermieten' }), h('div', { class: 'mod-body' }, slider('month', 'Nettomiete im Monat', 500, 12000, 50), slider('costs', 'Unterhalt vom Kaufpreis im Jahr', 0, 3, .1, pct), slider('empty', 'Leerstand', 0, 20, 1, pct))),
      h('section', { class: 'panel glass' }, yld)),
    h('p', { class: 'muted small', style: { maxWidth: '62ch' }, text: 'Schweizer Faustregeln: 5 % kalkulatorischer Zins, 1 % Nebenkosten, Amortisation auf zwei Drittel in 15 Jahren. Ohne Steuern. Jede Bank prüft selbst; das ist keine Finanzberatung.' })));
  return { unmount() {} };
}
