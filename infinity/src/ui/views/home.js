/* Zentrale: JARVIS-Präsenz, Begrüssung, relevante Hinweise, Gespräch.
   Die Oberfläche passt sich an: Ruhe · Eingabe · Gespräch · Zuhören. */
import { h } from '../dom.js';
import { unfold } from '../liquid.js';
import { greeting } from '../../services/context.js';
import { FORMS } from '../../render/forms.js';
import { OS } from '../../os.js';

const SUGGEST = ['Wie wird das Wetter heute?', 'Was kannst du schon?', 'Öffne die Einstellungen'];
const FORM_DESC = { core: 'Energiekern in Glas', sentinel: 'Gestalt aus Glas und Licht', neural: 'Lebendes Netz', minimal: 'Kompakt für jeden Tag' };

export async function mount(root) {
  const { bus, kernel, log, resources, guard, presence, store, voice, feedback } = OS;
  const ai = kernel.get('ki');
  /* Lichtteilchen um die Präsenz – organisch, zufällig verteilt */
  const motes = h('div', { class: 'motes', 'aria-hidden': 'true' });
  for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28, r0 = 30 + Math.random() * 14, r1 = r0 + 6 + Math.random() * 10;
    motes.append(h('i', { style: { '--x0': Math.cos(a) * r0 + 'vmin', '--y0': Math.sin(a) * r0 * .7 + 'vmin', '--x1': Math.cos(a + .5) * r1 + 'vmin', '--y1': Math.sin(a + .5) * r1 * .7 - 6 + 'vmin', '--d': 7 + Math.random() * 6 + 's', '--delay': -Math.random() * 10 + 's' } })); }
  const host = h('div', { class: 'entity-host' });
  const stage = h('div', { class: 'stage' }, h('div', { class: 'halo' }), motes, h('div', { class: 'entity-css chrome', 'aria-hidden': 'true' }), host);

  const lastGreet = store.read('greet') || '';
  const g = greeting(new Date(), null, lastGreet); store.write('greet', g.key);
  const stateLbl = h('span', { text: presence.current().label });
  const stateBtn = h('button', { class: 'state', type: 'button', 'aria-label': 'Was JARVIS gerade tut' }, h('i'), stateLbl);
  const hintsBox = h('div', { class: 'hints', 'aria-live': 'polite' });
  const convo = h('div', { class: 'convo', 'aria-live': 'polite' });
  const transcript = h('p', { class: 'transcript', 'aria-live': 'polite', hidden: true });
  const chips = h('div', { class: 'suggest' }, SUGGEST.map(s => h('button', { class: 'pill', type: 'button', text: s, onclick: () => OS.handle(s, 'chip') })));
  const sec = h('section', { class: 'home', 'aria-labelledby': 'greet' },
    stage, h('div', { class: 'greet' }, h('h1', { class: 'title', id: 'greet', text: g.text })), stateBtn, transcript, hintsBox, chips, convo);
  root.append(sec);

  /* ---------- Modus der Oberfläche ---------- */
  let focused = false, thinking = null, gone = false;
  const setMode = () => {
    const listening = voice.listening();
    const m = listening ? 'zuhoeren' : convo.children.length ? 'gespraech' : focused ? 'eingabe' : 'ruhe';
    document.body.dataset.mode = m; transcript.hidden = !listening;
  };
  /* ---------- relevante Hinweise ---------- */
  const drawHints = () => {
    const list = OS.hints ? OS.hints() : [];
    hintsBox.replaceChildren(...list.map(x => h('button', { class: 'hint glass', type: 'button', 'data-level': x.level, onclick: e => x.id === 'rain' || x.id === 'ice' || x.id === 'wind' || x.id === 'snow' ? OS.openWeather(e.currentTarget) : OS.go('#/system') }, h('span', { class: 'dot' }), h('span', { text: x.text }))));
  };
  /* ---------- Gespräch ---------- */
  function depth() { const items = [...convo.children]; items.forEach((el, i) => { const d = Math.min(3, Math.floor((items.length - 1 - i) / 2)); el.classList.remove('depth-1', 'depth-2', 'depth-3'); if (d) el.classList.add('depth-' + d); }); }
  function add(m, quiet) {
    if (thinking) { thinking.remove(); thinking = null; }
    const el = h('div', { class: 'msg ' + (m.role === 'user' ? 'me' : 'ai glass') }, m.content);
    if (m.role !== 'user' && (m.source || m.error)) el.append(h('span', { class: 'meta', text: m.error ? 'OFFLINE' : 'LIVE · ' + m.source }));
    convo.append(el); depth(); setMode();
    if (!quiet) requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', behavior: document.body.dataset.motion ? 'auto' : 'smooth' }));
  }
  const offs = [
    bus.on('presence', s => { stateLbl.textContent = s.label; }),
    bus.on('ai:message', m => { add(m); if (m.role === 'assistant' && !m.error) voice.speak(m.content); if (m.role === 'assistant') feedback.haptic(m.error ? 'warn' : 'light'); }),
    bus.on('ai:state', s => { if (s === 'thinking' && !thinking) { thinking = h('div', { class: 'msg ai glass thinking', 'aria-label': 'JARVIS denkt nach' }, h('i'), h('i'), h('i')); convo.append(thinking); depth(); setMode(); } }),
    bus.on('voice:listening', on => { if (on) transcript.textContent = 'Ich höre …'; setMode(); }),
    bus.on('voice:interim', t => { transcript.textContent = t; }),
    bus.on('voice:final', t => { transcript.textContent = t; }),
    bus.on('input:focus', on => { focused = on; setMode(); }),
    bus.on('hints', drawHints),
  ];
  (ai ? ai.history() : []).filter(m => m.role === 'user' || (m.role === 'assistant' && !m.tool_calls)).forEach(m => add(m, true));
  drawHints(); setMode();

  /* ---------- Tippen auf den Zustand: was JARVIS gerade tut + Erscheinungsform ---------- */
  stateBtn.addEventListener('click', () => unfold(stateBtn, sh => {
    const s = presence.current(), f = presence.facts();
    sh.append(h('p', { class: 'eyebrow', text: 'JARVIS' }), h('h2', { text: s.label }),
      h('p', { class: 'lead', text: 'Ich zeige nur, was ich wirklich tue. Jeder Zustand stammt aus einem echten Ereignis.' }),
      h('div', { class: 'rows' },
        row('Sprachmodell', f.chatDown ? 'zuletzt nicht erreichbar' : 'bereit', f.chatDown ? 'OFFLINE' : 'LIVE'),
        row('Spracheingabe', voice.canListen ? 'verfügbar' : 'von diesem Browser nicht unterstützt', voice.canListen ? 'LIVE' : 'NICHT EINGERICHTET'),
        row('Vorlesen', store.settings().speakReplies ? 'Gerätestimme an' : 'aus – in den Einstellungen', store.settings().speakReplies ? 'LIVE' : 'NICHT EINGERICHTET'),
        row('Verbindung', f.offline ? 'keine Internetverbindung' : 'online', f.offline ? 'OFFLINE' : 'LIVE')),
      h('h3', { text: 'Erscheinungsform', style: { margin: '16px 0 8px' } }), formPicker());
  }, { label: 'Zustand von JARVIS', bus, feedback }));

  /* ---------- 3D-Präsenz in eigener Fehlergrenze: fällt sie aus, bleibt die CSS-Gestalt ---------- */
  const intro = OS.takeIntro ? OS.takeIntro() : { ms: 700, variant: 0 };
  let entity = null;
  await kernel.start('präsenz', async () => {
    const { mountEntity } = await import('../../render/entity.js');
    if (gone || !sec.isConnected) return null;
    entity = mountEntity(host, { resources, bus, log, guard, presence, store, ambience: OS.ambience, intro });
    return entity;
  });
  return { unmount() { gone = true; offs.forEach(f => f()); entity && entity.unmount(); delete document.body.dataset.mode; } };
}

function row(title, sub, status) { return h('div', { class: 'row' }, h('div', {}, h('b', { text: title }), h('small', { text: sub })), h('span', { class: 'badge', 'data-s': status, text: status })); }

/* Auswahl der Erscheinungsform – wirkt sofort, im selben Grafikkontext */
export function formPicker() {
  const { store, bus, feedback } = OS;
  const wrap = h('div', { class: 'forms', role: 'group', 'aria-label': 'Erscheinungsform' });
  Object.entries(FORMS).forEach(([k, f]) => wrap.append(h('button', { class: 'form-card', type: 'button', 'data-form': k, 'aria-pressed': String((store.settings().form || 'core') === k),
    onclick: e => { store.set({ form: k }); bus.emit('form', k); feedback.both('light', 'tap'); wrap.querySelectorAll('.form-card').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } },
    formIcon(k), h('span', { text: f.label }), h('small', { text: FORM_DESC[k] }))));
  return wrap;
}
function formIcon(k) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 52 52'); s.setAttribute('class', 'form-icon'); s.setAttribute('aria-hidden', 'true');
  const src = {
    core: '<defs><radialGradient id="gc" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#9fd8ff"/><stop offset="1" stop-color="#9fd8ff" stop-opacity="0"/></radialGradient></defs><circle cx="26" cy="26" r="21" fill="rgba(159,216,255,.08)" stroke="rgba(255,255,255,.45)"/><ellipse cx="26" cy="26" rx="16" ry="6" fill="none" stroke="#cfe4f5" transform="rotate(-25 26 26)"/><ellipse cx="26" cy="26" rx="12" ry="5" fill="none" stroke="#9fb2c6" transform="rotate(40 26 26)"/><circle cx="26" cy="26" r="7" fill="url(#gc)"/>',
    sentinel: '<path d="M26 8c5 0 8 4 8 9s-3 9-8 9-8-4-8-9 3-9 8-9z M10 44c0-8 7-13 16-13s16 5 16 13" fill="rgba(159,216,255,.12)" stroke="rgba(207,238,255,.8)"/><path d="M21 17h10" stroke="#9fd8ff" stroke-width="2" stroke-linecap="round"/>',
    neural: '<g stroke="rgba(159,216,255,.55)"><path d="M10 20L22 12 36 16 42 28 34 40 18 40 10 30z M22 12L26 26 36 16 M26 26L42 28 M26 26L18 40 M26 26L10 20 M26 26L34 40"/></g><g fill="#dff3ff"><circle cx="10" cy="20" r="2"/><circle cx="22" cy="12" r="2"/><circle cx="36" cy="16" r="2"/><circle cx="42" cy="28" r="2"/><circle cx="34" cy="40" r="2"/><circle cx="18" cy="40" r="2"/><circle cx="10" cy="30" r="2"/><circle cx="26" cy="26" r="3"/></g>',
    minimal: '<defs><radialGradient id="gm" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#cfe4f5"/><stop offset="1" stop-color="#3a4a5e"/></radialGradient></defs><circle cx="26" cy="26" r="12" fill="url(#gm)"/><ellipse cx="26" cy="27" rx="20" ry="5" fill="none" stroke="rgba(207,238,255,.7)" transform="rotate(-12 26 27)"/>',
  }[k];
  s.innerHTML = src; return s;
}
