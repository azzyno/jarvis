/* KI-Schicht: Gespräch mit dem bestehenden Sprachmodell-Endpunkt (/api/chat).
   Das Modell entscheidet selbst, welche Werkzeuge es braucht; ausgeführt werden sie hier im Client.
   Phase 1: Wetter und Navigation. Alle anderen Werkzeuge antworten ehrlich mit «noch nicht angebunden».
   Gesprächsverlauf nur im Arbeitsspeicher – gespeichert wird erst mit Zustimmung (Phase 2). */

const MAX_TOOL_ROUNDS = 3;

export function createAI({ api, bus, log, tools }) {
  const history = [];
  let busy = false;
  const setState = s => { document.body.dataset.ai = s; bus.emit('ai:state', s); };
  setState('idle');

  async function exec(call) {
    const name = call.function && call.function.name;
    let args = {}; try { args = JSON.parse(call.function.arguments || '{}'); } catch (e) {}
    const fn = tools[name];
    if (!fn) return JSON.stringify({ status: 'NICHT EINGERICHTET', hinweis: `Das Werkzeug ${name} ist in JARVIS INFINITY noch nicht angebunden. Sag das dem Boss ehrlich und biete an, was jetzt schon geht.` });
    try { return JSON.stringify(await fn(args)); }
    catch (e) { log.warn('werkzeug', `${name}: ${e.message}`); return JSON.stringify({ status: 'OFFLINE', fehler: e.message }); }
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
        const d = await api.call('chat', 'chat', { method: 'POST', body: { messages: history.slice(-24) }, timeout: 30000, retry: false });
        const m = d.message || {};
        if (m.tool_calls && m.tool_calls.length && round < MAX_TOOL_ROUNDS) {
          history.push({ role: 'assistant', content: m.content || '', tool_calls: m.tool_calls });
          bus.emit('ai:tools', m.tool_calls.map(c => c.function && c.function.name));
          for (const c of m.tool_calls) history.push({ role: 'tool', tool_call_id: c.id, content: await exec(c) });
          continue;
        }
        const content = (m.content || '').trim() || 'Ich habe dazu gerade keine Antwort, Boss.';
        history.push({ role: 'assistant', content });
        api.mark('chat', 'LIVE', d.quelle || 'Sprachmodell');
        bus.emit('ai:message', { role: 'assistant', content, source: d.quelle || null });
        setState('idle');
        return content;
      }
    } catch (e) {
      history.length = mark0;   // fehlgeschlagene Runde nicht im Verlauf behalten
      api.mark('chat', e.code === 'CIRCUIT' ? 'OFFLINE' : e.code === 403 ? 'NICHT EINGERICHTET' : 'OFFLINE', e.message);
      const msg = e.code === 403 ? 'Das Backend nimmt Anfragen nur von der freigegebenen JARVIS-Adresse an.' : `Ich erreiche mein Sprachmodell gerade nicht (${e.message}). Alles andere funktioniert weiter.`;
      bus.emit('ai:message', { role: 'assistant', content: msg, error: true });
      setState('error'); setTimeout(() => setState('idle'), 2500);
      return null;
    } finally { busy = false; }
  }
  return { send, busy: () => busy, history: () => history.slice() };
}
