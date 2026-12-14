/* Zentrale: JARVIS-Präsenz, Begrüssung, Gespräch. */
import { h, greeting } from '../dom.js';
import { OS } from '../../os.js';

const SUGGEST = ['Wie wird das Wetter heute?', 'Was kannst du schon?', 'Öffne das System'];

export async function mount(root) {
  const { bus, kernel, log, resources, guard } = OS;
  const ai = kernel.get('ki');
  const stage = h('div', { class: 'stage' }, h('div', { class: 'halo' }), h('div', { class: 'entity-css', 'aria-hidden': 'true' }), h('div', { class: 'entity-host', id: 'entityHost' }));
  const g = greeting();
  const status = h('span', { class: 'state', id: 'aiState' }, h('i'), h('span', { text: 'Bereit' }));
  const convo = h('div', { class: 'convo', id: 'convo', 'aria-live': 'polite' });
  const input = h('input', { id: 'cmd', type: 'text', enterkeyhint: 'send', autocomplete: 'off', placeholder: 'Sag oder schreib, Boss …', 'aria-label': 'Nachricht an JARVIS', maxlength: '800' });
  const send = h('button', { class: 'send', type: 'submit', 'aria-label': 'Senden', text: '→' });
  const form = h('form', { class: 'cmd glass', role: 'search', onsubmit: e => { e.preventDefault(); ask(input.value); } }, input, send);
  const chips = h('div', { class: 'suggest' }, SUGGEST.map(s => h('button', { class: 'btn', type: 'button', text: s, onclick: () => ask(s) })));

  const sec = h('section', { class: 'home', 'aria-labelledby': 'greet' },
    stage,
    h('div', { class: 'greet' }, h('p', { class: 'eyebrow', text: 'Persönliches Betriebssystem' }), h('h1', { class: 'h1', id: 'greet', text: `${g}${g === 'Noch wach' ? ', Boss?' : ', Boss.'}` }), status),
    chips, convo);
  root.append(sec, form);   /* Eingabe ausserhalb der animierten Ansicht: bleibt fest über dem Dock */
  let gone = false;

  const STATES = { idle: 'Bereit', thinking: 'Denkt nach …', error: 'Verbindung gestört', speaking: 'Spricht', listening: 'Hört zu' };
  const offs = [
    bus.on('ai:state', s => { status.lastChild.textContent = STATES[s] || s; send.disabled = s === 'thinking'; }),
    bus.on('ai:message', m => add(m)),
    bus.on('ai:tools', names => { status.lastChild.textContent = 'Nutzt ' + names.map(n => String(n).replace('jarvis_', '')).join(', ') + ' …'; }),
  ];
  (ai ? ai.history() : []).filter(m => m.role === 'user' || (m.role === 'assistant' && !m.tool_calls)).forEach(m => add(m, true));

  function add(m, quiet) {
    const el = h('div', { class: 'msg ' + (m.role === 'user' ? 'me' : 'ai glass') }, m.content);
    if (m.role !== 'user' && (m.source || m.error)) el.append(h('span', { class: 'meta', text: m.error ? 'OFFLINE' : 'LIVE · ' + m.source }));
    convo.append(el);
    if (!quiet) el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  async function ask(text) {
    if (!text.trim()) return;
    if (!ai) { add({ role: 'assistant', content: 'Die KI-Schicht ist ausgefallen. Navigation und System funktionieren weiter.', error: true }); return; }
    input.value = ''; chips.hidden = true;
    await ai.send(text);
  }

  /* 3D-Präsenz in eigener Fehlergrenze: fällt sie aus, bleibt die CSS-Gestalt */
  let entity = null;
  await kernel.start('präsenz', async () => {
    const { mountEntity } = await import('../../render/entity.js');
    if (gone || !sec.isConnected) return null;   /* Ansicht schon verlassen → keinen Grafikkontext mehr anlegen */
    entity = mountEntity(stage.querySelector('#entityHost'), { resources, bus, log, guard });
    return entity;
  });
  return { unmount() { gone = true; offs.forEach(f => f()); entity && entity.unmount(); } };
}
