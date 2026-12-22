/* NEXORA und Xwîn Serîno: je eine eigene Zentrale mit eigenen Daten. */
import { h, toast } from '../dom.js';
import { fmt } from '../module.js';
import { KINDS, daysTo, inDays } from '../../mind/ventures.js';
import { OS } from '../../os.js';

export async function mount(root, { kind }) {
  const { ventures: V, bus, feedback } = OS, K = KINDS[kind]; if (!V) throw new Error('Die Zentralen sind ausgefallen.');
  const head = h('div', { class: 'strip' }), list = h('div', { class: 'jobs' }), chf = n => 'CHF ' + fmt(n, 0); let cost = false;
  const tile = (l, v, s) => h('div', { class: 'tile' }, h('span', { text: l }), h('b', { text: v }), h('small', { text: s || ' ' }));
  const name = h('input', { class: 'field', id: 'vName', maxlength: '80', placeholder: K.ph, 'aria-label': K.item }), date = h('input', { class: 'field', id: 'vDate', type: 'date', 'aria-label': K.date }), sum = K.money && h('input', { class: 'field', id: 'vSum', inputmode: 'decimal', placeholder: 'CHF', 'aria-label': 'Betrag in CHF' });
  const sw = K.money && h('div', { class: 'seg', role: 'group', 'aria-label': 'Art' }, [['Auftrag', false], ['Ausgabe', true]].map(([t, v]) => h('button', { type: 'button', text: t, 'aria-pressed': String(v === cost), onclick: e => { cost = v; sw.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } })));
  function draw() {
    const s = V.sums(kind), nx = s.next ? daysTo(s.next.termin) : null;
    head.replaceChildren(...(K.money ? [tile('In Arbeit', String(s.offen), s.ausstehend ? chf(s.ausstehend) : 'kein Betrag'), tile('Bezahlt', fmt(s.bezahlt, 0), 'CHF'), tile('Gewinn', fmt(s.gewinn, 0), s.ausgaben ? `nach ${chf(s.ausgaben)}` : 'CHF')] : [tile('In Arbeit', String(s.offen), 'Songs'), tile('Veröffentlicht', String(s.fertig), 'Songs'), tile('Nächster Release', s.next ? (nx < 0 ? 'Überfällig' : nx === 0 ? 'Heute' : nx + (nx === 1 ? ' Tag' : ' Tage')) : '–', s.next ? s.next.name : 'kein Datum')]));
    const L = V.list(kind); list.replaceChildren(...(L.length ? L.map(i => { const at = K.steps.indexOf(i.schritt), d = daysTo(i.termin), over = d != null && d < 0 && i.schritt !== K.end, out = i.schritt === 'Ausgabe';
      return h('article', { class: 'job glass' + (i.schritt === K.end ? ' fin' : '') }, h('header', {}, h('h3', { text: i.name }), i.betrag > 0 && h('b', { class: 'fig', text: (out ? '−' : '') + fmt(i.betrag, 0) }), h('button', { class: 'x', type: 'button', 'aria-label': i.name + ' löschen', text: '×', onclick: () => { const x = V.remove(kind, i.id); toast('Gelöscht', 5000, { text: 'Rückgängig', run: () => V.restore(kind, x) }); } })),
        out ? h('p', { class: 'muted small', text: 'Ausgabe' }) : [h('div', { class: 'track', 'aria-hidden': 'true' }, K.steps.map((_, k) => h('i', { class: k <= at ? 'on' : '' }))), h('div', { class: 'job-b' }, h('p', {}, h('b', { text: i.schritt }), i.termin && h('small', { class: over ? 'late' : '', text: `${K.date} ${new Date(i.termin + 'T12:00').toLocaleDateString('de-CH', { day: 'numeric', month: 'short' })}, ${i.schritt === K.end ? 'erreicht' : inDays(d)}` })),
          at < K.steps.length - 1 ? h('button', { class: 'liquid-btn primary', type: 'button', text: 'Weiter: ' + K.steps[at + 1], 'aria-label': `${i.name}: weiter zu ${K.steps[at + 1]}`, onclick: () => { feedback.both('light', 'tap'); V.step(kind, i.id, K.steps[at + 1]); toast(`${i.name}: ${K.steps[at + 1]}`, 5000, { text: 'Zurück', run: () => V.step(kind, i.id, K.steps[at]) }); } }) : null),
          i.schritt !== K.end && h('button', { class: 'txt', type: 'button', text: K.askText, onclick: () => OS.handle(K.ask(i), 'chip') })]); }) : [h('p', { class: 'muted', style: { textAlign: 'center' }, text: `Noch leer. Trag deinen ersten ${K.item} ein.` })]));
  }
  root.append(h('section', { class: 'space wide', 'aria-labelledby': 'wt' }, h('h1', { class: 'title', id: 'wt', text: K.name }), h('p', { class: 'muted', style: { margin: 0 }, text: K.eyebrow }), head,
    h('form', { class: 'panel glass vform', onsubmit: e => { e.preventDefault(); const v = String(sum ? sum.value : 0).replace(/['’ ]/g, '').replace(',', '.'); if (sum && v && !(+v >= 0)) return toast('Der Betrag ist keine Zahl.'); if (cost && !(+v > 0)) return toast('Eine Ausgabe braucht einen Betrag.'); if (!V.add(kind, { name: name.value, betrag: v, termin: date.value, ausgabe: cost })) return name.focus(); name.value = date.value = ''; if (sum) sum.value = ''; feedback.both('light', 'tap'); } }, sw, name, h('div', { class: 'inline' }, h('label', { class: 'dl' }, h('span', { text: K.date }), date), sum), h('button', { class: 'liquid-btn primary', type: 'submit', text: 'Eintragen' })),
    list, h('p', { class: 'muted small', style: { maxWidth: '56ch' }, text: K.money ? 'Liegt nur auf diesem Gerät und getrennt von Onlyhair. Fiverr, GitHub und Rechnungen sind noch nicht verbunden. Fragst du JARVIS nach Aufträgen, gehen Namen und Beträge ans Sprachmodell.' : 'Liegt nur auf diesem Gerät. Spotify, YouTube und recordJet sind noch nicht verbunden, darum siehst du keine Streams und Einnahmen.' })));
  draw(); const off = bus.on('zentrale', k => k === kind && draw()); return { unmount: off };
}
