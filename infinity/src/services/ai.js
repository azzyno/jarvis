/* KI-Schicht: Gespräch mit dem bestehenden Sprachmodell-Endpunkt (/api/chat).
   Das Modell entscheidet selbst, welche Werkzeuge es braucht; ausgeführt werden sie hier im Client.
   Nicht angebundene Werkzeuge antworten ehrlich mit «noch nicht angebunden».
   Gesprächsverlauf nur im Arbeitsspeicher; dauerhaft merkt sich JARVIS nur, was im Gedächtnis steht. */

import { directive } from '../mind/regie.js';
const MAX_TOOL_ROUNDS = 3;

export function createAI({ api, bus, log, tools, control = null, context = () => '' }) {
  let seq = 0;
  const history = [];
  let busy = false;
  const setState = s => { document.body.dataset.ai = s; bus.emit('ai:state', s); };
  setState('idle');

  async function exec(call) {
    const name = call.function && call.function.name;
    let args = {}; try { args = JSON.parse(call.function.arguments || '{}'); } catch (e) {}
    const fn = tools[name];
    if (!fn) return JSON.stringify({ status: 'NICHT EINGERICHTET', hinweis: `Das Werkzeug ${name} ist in JARVIS INFINITY noch nicht angebunden. Sag das dem Boss ehrlich und biete an, was jetzt schon geht.` });
    const may = control ? control.check(name) : 'ok';
    if (may === 'no') return JSON.stringify({ status: 'NICHT ERLAUBT', hinweis: `Autonomiestufe ${control.level()} erlaubt das nicht. Sag dem Boss, dass er die Stufe unter Transcendence ändern kann.` });
    if (may === 'ask') { control.ask('Notiz speichern', [args.thema, args.inhalt].filter(Boolean).join(': ').slice(0, 300), () => fn(args)); return JSON.stringify({ status: 'FREIGABE ERFORDERLICH', hinweis: 'Noch nicht gespeichert. Der Boss muss es unten antippen und freigeben.' }); }
    const act = { id: 'w' + ++seq, kind: 'tool', name, label: name.replace('jarvis_', '').replace(/_/g, ' ') }; bus.emit('act:start', act);
    try { const r = await fn(args); bus.emit('act:end', { ...act, ok: true }); return JSON.stringify(r); }
    catch (e) { bus.emit('act:end', { ...act, ok: false, error: e.message }); log.warn('werkzeug', `${name}: ${e.message}`); return JSON.stringify({ status: 'OFFLINE', fehler: e.message }); }
  }

  /* Nur passende Notizen aus dem Gedächtnis mitgeben, und nur mit Zustimmung (siehe mind/memory.js) */
  function withContext(q) {
    let list = history.slice(-22); while (list.length && list[0].role === 'tool') list = list.slice(1);
    const c = context(q); return c ? [{ role: 'system', content: c }, ...list] : list;
  }

  async function send(text) {
    text = String(text || '').trim();
    if (!text || busy) return null;
    busy = true; setState('thinking');
    const mark0 = history.length;
    history.push({ role: 'user', content: text });
    bus.emit('ai:message', { role: 'user', content: text });
    try {
      for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
        const d = await api.call('chat', 'chat', { method: 'POST', body: { messages: withContext(text) }, timeout: 30000, retry: false });
        const m = d.message || {};
        if (m.tool_calls && m.tool_calls.length && round < MAX_TOOL_ROUNDS) {
          history.push({ role: 'assistant', content: m.content || '', tool_calls: m.tool_calls });
          bus.emit('ai:tools', m.tool_calls.map(c => c.function && c.function.name));
          for (const c of m.tool_calls) history.push({ role: 'tool', tool_call_id: c.id, content: await exec(c) });
          continue;
        }
        const { text: rein, szene } = directive(m.content), content = rein || 'Ich habe dazu gerade keine Antwort, Boss.';
        history.push({ role: 'assistant', content });
        api.mark('chat', 'LIVE', d.quelle || 'Sprachmodell');
        if (szene) bus.emit('ai:szene', szene);
        bus.emit('ai:message', { role: 'assistant', content, source: d.quelle || null });
        bus.emit('ai:exchange', { frage: text, antwort: content });
        setState('idle');
        return content;
      }
    } catch (e) {
      history.length = mark0;   /* fehlgeschlagene Runde nicht im Verlauf behalten */
      if (e.code === 'STOP') { bus.emit('ai:message', { role: 'assistant', content: 'Not-Aus ist aktiv, Boss. Ich sende nichts, bis du mich wieder freigibst.', local: true }); setState('idle'); return null; }
      api.mark('chat', e.code === 'CIRCUIT' ? 'OFFLINE' : e.code === 403 ? 'NICHT EINGERICHTET' : 'OFFLINE', e.message);
      const msg = e.code === 403 ? 'Das Backend nimmt Anfragen nur von der freigegebenen JARVIS-Adresse an.' : `Ich erreiche mein Sprachmodell gerade nicht (${e.message}). Alles andere funktioniert weiter.`;
      bus.emit('ai:message', { role: 'assistant', content: msg, error: true });
      setState('error'); setTimeout(() => setState('idle'), 2500);
      return null;
    } finally { busy = false; }
  }
  return { send, busy: () => busy, history: () => history.slice() };
}
