/* Alltag: Briefing aus echten Daten, Aufgaben und Erinnerungen. */
import { h, badge, toast } from '../dom.js';
import { readTime } from '../../mind/intents.js';
import { parseIntent } from '../../mind/intents.js';
import { OS } from '../../os.js';

export async function mount(root) {
  const { tasks, live, bus, voice, feedback } = OS; let gone = false, last = null, run = 0;
  const parts = h('div', { class: 'brief', 'aria-live': 'polite' }), list = h('div', { class: 'rows' });
  const read = h('button', { class: 'liquid-btn primary', type: 'button', text: 'Vorlesen', disabled: true, onclick: () => { if (voice.speaking()) return voice.stopSpeaking(); if (last) voice.speak(last.text, true); } });
  if (!voice.canSpeak) read.hidden = true;
  const LINK = { wetter: null, aufgaben: null, maerkte: '#/welt/finanzen', welt: '#/welt/intelligenz' };
  async function briefing(speak) {
    const my = ++run; read.disabled = true; parts.replaceChildren(...['Wetter', 'Aufgaben', 'Märkte', 'Weltlage'].map(t => h('div', { class: 'brief-row wait' }, h('b', { text: t }), h('p', { text: 'Wird geholt …' }))));
    const b = await live.briefing(); if (gone || my !== run) return; last = b; read.disabled = false;
    parts.replaceChildren(...b.parts.map((p, i) => h(LINK[p.id] ? 'a' : 'div', { class: 'brief-row', href: LINK[p.id], style: { '--i': i } }, h('b', { text: p.titel }), h('p', { text: p.text }), p.status !== 'LIVE' && badge(p.status))));
    if (speak) voice.speak(b.text, true);
  }
  const drawTasks = () => list.replaceChildren(...(tasks.list().length ? tasks.list().map(t => { const over = t.um && !t.ok && t.um < Date.now();
    return h('div', { class: 'row task' + (t.ok ? ' ok' : '') }, h('button', { class: 'check', type: 'button', role: 'checkbox', 'aria-checked': String(t.ok), onclick: () => { feedback.haptic('light'); tasks.toggle(t.id); } }, h('i'), h('span', {}, t.text, t.um && h('small', { class: over ? 'late' : '', text: new Date(t.um).toLocaleString('de-CH', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + (over ? ' · überfällig' : '') }))),
      h('button', { class: 'x', type: 'button', 'aria-label': t.text + ' löschen', text: '×', onclick: () => tasks.remove(t.id) })); }) : [h('p', { class: 'muted', text: 'Nichts offen. Füge unten etwas hinzu.' })]));
  const inp = h('input', { class: 'field', type: 'text', id: 'taskIn', maxlength: '200', placeholder: 'Zahnarzt morgen um 9 Uhr', 'aria-label': 'Neue Aufgabe' });
  const add = e => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; const i = parseIntent(/^(erinner|aufgabe)/i.test(v) ? v : 'Aufgabe: ' + v), z = readTime(v); tasks.add(i && i.text || v, i ? i.um : z && z.um); inp.value = ''; if (i && i.um) toast('Ich melde mich, solange JARVIS geöffnet ist.'); };
  root.append(h('section', { class: 'space wide', 'aria-labelledby': 'wt' }, h('p', { class: 'eyebrow', text: 'Alltag' }), h('h1', { class: 'title', id: 'wt', text: new Date().toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }) }),
    h('div', { class: 'duo' }, h('section', { class: 'panel glass' }, h('div', { class: 'p-head' }, h('h2', { text: 'Briefing' }), read), parts),
      h('section', { class: 'panel glass' }, h('div', { class: 'p-head' }, h('h2', { text: 'Aufgaben' })), list, h('form', { class: 'inline', onsubmit: add }, inp, h('button', { class: 'b-btn main', type: 'submit', 'aria-label': 'Aufgabe hinzufügen', text: '+' })),
        h('p', { class: 'muted small', text: 'Erinnerungen klingeln nur, solange JARVIS geöffnet ist. Mitteilungen bei geschlossener App sind noch nicht eingerichtet.' })))));
  drawTasks(); const sp = OS.readBriefing; OS.readBriefing = false; briefing(sp).catch(e => { if (!gone) parts.replaceChildren(h('p', { class: 'muted', text: 'Das Briefing ist ausgefallen: ' + e.message })); });
  const offs = [bus.on('aufgaben', drawTasks), bus.on('briefing:start', () => briefing(OS.readBriefing)), bus.on('voice:speaking', on => { read.textContent = on ? 'Stopp' : 'Vorlesen'; })];
  return { unmount() { gone = true; offs.forEach(f => f()); } };
}
