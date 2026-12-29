/* Projekte · Die Schmiede: ein Satz genügt, und JARVIS baut sich ein neues Werkzeug. */
import { h } from '../dom.js';
import { moduleGrid } from '../module.js';
import { OS } from '../../os.js';

const IDEAS = ['Wasser-Zähler mit Ziel 8 Gläser', 'Rechner für Trinkgeld', 'Countdown bis Newroz', 'Timer für Pasta mit 11 Minuten', 'Einkaufsliste mit Milch, Brot und Eier'];
export async function mount(root) {
  const { forge, bus, feedback, voice, log } = OS;
  if (!forge) throw new Error('Die Schmiede konnte nicht starten.');
  const inp = h('input', { class: 'field', id: 'wish', type: 'text', maxlength: '400', placeholder: 'Bau mir einen …', 'aria-label': 'Was soll JARVIS bauen?', enterkeyhint: 'go' });
  const go = h('button', { class: 'liquid-btn primary', type: 'submit', text: 'Bauen' }), msg = h('p', { class: 'muted small', 'aria-live': 'polite' });
  const anvil = h('div', { class: 'anvil', 'aria-hidden': 'true' }, [0, 1, 2, 3, 4, 5].map(i => h('i', { style: { '--i': i } })));
  const grid = moduleGrid(l => l, { empty: () => h('p', { class: 'muted', text: 'Noch kein Modul. Sag, was du brauchst, oder nimm eine Idee.' }) });
  let busy = false, gone = false;
  async function build(wish) {
    wish = String(wish || '').trim(); if (!wish || busy) return; busy = true; go.disabled = true; anvil.classList.add('on'); msg.textContent = `Ich baue: ${wish}`; bus.emit('ai:tools', ['schmiede']);
    try { const m = await forge.build(wish); if (gone) return; inp.value = ''; grid.draw(); feedback.both('medium', 'open'); msg.textContent = `${m.plan.titel} ist fertig.`; voice.speak(`${m.plan.titel} ist fertig, Boss.`);
      const el = grid.el.firstElementChild; el.classList.add('born'); el.scrollIntoView({ block: 'nearest', behavior: document.body.dataset.motion ? 'auto' : 'smooth' }); }
    catch (e) { log.warn('schmiede', e.message); if (!gone) { inp.value = wish; msg.textContent = `Das konnte ich nicht bauen (${e.message}). Zähler, Timer, Countdown und Listen gehen auch ohne Sprachmodell.`; feedback.haptic('warn'); voice.speak('Das konnte ich nicht bauen, Boss.'); } }
    finally { busy = false; go.disabled = false; anvil.classList.remove('on'); bus.emit('ai:state', 'idle'); }
  }
  root.append(h('section', { class: 'space wide', 'aria-labelledby': 'wt' }, h('p', { class: 'eyebrow', text: 'Projekte' }), h('h1', { class: 'title', id: 'wt', text: 'Eigene Module' }),
    h('p', { class: 'muted lead-s', text: 'Beschreib ein Werkzeug in einem Satz. JARVIS baut es, und es funktioniert sofort.' }), anvil,
    h('form', { class: 'inline big', onsubmit: e => { e.preventDefault(); build(inp.value); } }, inp, go), msg,
    h('div', { class: 'suggest' }, IDEAS.map(t => h('button', { class: 'pill', type: 'button', text: t, onclick: () => build(t) }))), grid.el));
  const off = bus.on('forge:wish', build); if (OS.forgeWish) { const w = OS.forgeWish; OS.forgeWish = null; build(w); }
  return { unmount() { gone = true; off(); grid.unmount(); } };
}
