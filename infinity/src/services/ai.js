/* KI-Schicht: Gespräch mit dem bestehenden Sprachmodell-Endpunkt (/api/chat).
   Das Modell entscheidet selbst, welche Werkzeuge es braucht; ausgeführt werden sie hier im Client.
   Nicht angebundene Werkzeuge antworten ehrlich mit «noch nicht angebunden».
   Gesprächsverlauf nur im Arbeitsspeicher; dauerhaft merkt sich JARVIS nur, was im Gedächtnis steht. */

import { directive, sprechbar } from '../mind/regie.js';
import { tun, planFrage, planSatz, geraten, abfahrtFrage, willSehen } from '../mind/werkzeuge.js';
const MAX_TOOL_ROUNDS = 6;

export function createAI({ api, bus, log, tools, control = null, context = () => '', geraet = null, konto = null, lagebild = () => ({}), store = null }) {
  let seq = 0;
  const history = [];
  let busy = false, frage = '';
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
    if (/city_3d|explore|flights|satellites|cameras|open|show_module/.test(name) && !willSehen(frage)) return JSON.stringify({ status: 'NICHT NÖTIG', hinweis: 'Der Boss will eine Antwort, keine Ansicht. Antworte ihm direkt.' });
    const act = { id: 'w' + ++seq, kind: 'tool', name, label: name.replace('jarvis_', '').replace(/_/g, ' ') }; bus.emit('act:start', act);
    try { const r = await fn(args); bus.emit('act:end', { ...act, ok: true }); return JSON.stringify(r); }
    catch (e) { bus.emit('act:end', { ...act, ok: false, error: e.message }); log.warn('werkzeug', `${name}: ${e.message}`); return JSON.stringify({ status: 'OFFLINE', fehler: e.message }); }
  }

  /* Nur passende Notizen aus dem Gedächtnis mitgeben, und nur mit Zustimmung (siehe mind/memory.js) */
  function withContext(q) {
    let list = history.slice(-22); while (list.length && list[0].role === 'tool') list = list.slice(1);
    const c = context(q); return c ? [{ role: 'system', content: c }, ...list] : list;
  }

  /* Der Server denkt mit eigenen Werkzeugen (os?a=denk). Kennt er das noch nicht, merkt sich INFINITY das für fünf Minuten und denkt wie bisher. */
  const merk = () => (store && store.read('denkt')) || {}; const kann = () => { const m = merk(); return m.ok !== false || m.v !== 2 || Date.now() - m.am > 3e5; }, setze = ok => store && store.write('denkt', { ok, am: Date.now(), v: 2 });
  let foto = null; const sicht = () => (foto && Date.now() - foto.am < 3e5 ? foto.url : null);   /* Das Foto lebt fünf Minuten im Arbeitsspeicher, für Rückfragen. Es wird nirgends gespeichert. */
  async function server(text) {
    if (!kann() || control && control.level() < 2) return null; const auth = !!(konto && konto.an()), L = lagebild();
    const H = history.filter(m => (m.role === 'user' || m.role === 'assistant') && m.content).slice(-14).map(m => ({ role: m.role, content: m.content }));
    try { const d = await api.call('chat', 'os?a=denk', { method: 'POST', auth, body: { messages: H, kontext: context(text), ...L, ...(sicht() ? { bild: sicht() } : {}) }, timeout: 58000, retry: false }); if (typeof d.text !== 'string') { setze(false); return null; } setze(true); return d; }
    catch (e) { if (e.code === 400 && /unbekannte Aktion/i.test(e.message) || e.code === 401 && /Bitte anmelden|einrichten/i.test(e.message + JSON.stringify(e.data || {}))) { setze(false); return null; } if (e.code === 401 && store) { store.setSession(null); bus.emit('konto'); } if (e.code === 'STOP') throw e; log.warn('denken', e.message); return null; }
  }
  async function send(text) {
    text = String(text || '').trim();
    if (!text || busy) return null;
    busy = true; frage = text; setState('thinking'); let plan = null;
    const mark0 = history.length;
    history.push({ role: 'user', content: text });
    bus.emit('ai:message', { role: 'user', content: text });
    try {
      const g = await server(text); if (!g && sicht()) { foto = null; throw new Error('das Foto kann ich gerade nicht ansehen'); }
      if (g) { (g.karten || []).forEach(k => bus.emit('karte', k)); const { text: roh, szene } = directive(g.text), rein = sprechbar(roh), pk = (g.karten || []).find(k => k.art === 'tagesplan'), content = pk && (geraten(rein, pk.daten) || rein.length > 520) ? planSatz(pk.daten) : rein || 'Erledigt, Boss.'; history.push({ role: 'assistant', content }); api.mark('chat', 'LIVE', g.quelle || 'Sprachmodell'); if (szene && (szene.type !== 'flug' || willSehen(text))) bus.emit('ai:szene', szene); bus.emit('ai:message', { role: 'assistant', content, source: g.quelle || null, quellen: g.quellen || [] }); (g.aktionen || []).forEach(a => bus.emit('ai:aktion', a)); bus.emit('ai:exchange', { frage: text, antwort: content }); setState('idle'); return content; }
      if (merk().ok && (text.match(/\d+/g) || []).length > 1 && /\b(jahr|monat|total|zusammen|prozent|kostet|macht|bleibt|wie ?viel|rechne)/i.test(text)) throw new Error('und im Kopf rechne ich nicht');   /* der alte Weg kann Zahlen nicht gegenprüfen */
      /* Tagesfragen: erst rechnen, dann sprechen. So stimmen die Zeiten, egal was das Sprachmodell kann. */
      const darf = geraet && !(control && control.level() < 2), pt = darf && planFrage(text); if (pt) { const act = { id: 'w' + ++seq, kind: 'tool', name: 'tag_planen', label: 'Tag planen' }; bus.emit('act:start', act); let p = null; try { p = await geraet.tag_planen({ tag: pt }); } catch (e) { log.warn('tagesplan', e.message); } bus.emit('act:end', { ...act, ok: !!p }); if (p) { plan = p; const { ablauf, aufstehen_ms, losfahren_ms, ...k } = p; history.push({ role: 'system', content: 'Soeben für diese Frage gerechnet, Zahlen unverändert übernehmen, in höchstens vier gesprochenen Sätzen antworten, ohne Listen: ' + JSON.stringify(k).slice(0, 4000) }); } }
      const ht = darf && !pt && abfahrtFrage(text); if (ht) { const act = { id: 'w' + ++seq, kind: 'tool', name: 'abfahrten', label: 'Abfahrten' }; bus.emit('act:start', act); let r = null; try { r = await geraet.abfahrten({ haltestelle: ht }); } catch (e) { log.warn('abfahrten', e.message); } bus.emit('act:end', { ...act, ok: !!r }); if (r) history.push({ role: 'system', content: 'Soeben live abgefragt, nur diese Abfahrten nennen, kurz antworten: ' + JSON.stringify(r).slice(0, 2500) }); }
      for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
        const d = await api.call('chat', 'chat', { method: 'POST', body: { messages: withContext(text) }, timeout: 30000, retry: false });
        const m = d.message || {};
        if (m.tool_calls && m.tool_calls.length && round < MAX_TOOL_ROUNDS) {
          history.push({ role: 'assistant', content: m.content || '', tool_calls: m.tool_calls });
          bus.emit('ai:tools', m.tool_calls.map(c => c.function && c.function.name));
          for (const c of m.tool_calls) history.push({ role: 'tool', tool_call_id: c.id, content: await exec(c) });
          continue;
        }
        const T = darf && round < MAX_TOOL_ROUNDS && tun(m.content); if (T && geraet.hat(T.name)) { const act = { id: 'w' + ++seq, kind: 'tool', name: T.name, label: T.name.replace(/_/g, ' ') }; bus.emit('act:start', act); let r; try { r = await geraet.liste[T.name](T.args); } catch (e) { r = { fehler: e.message }; } bus.emit('act:end', { ...act, ok: !r.fehler }); const { ablauf, aufstehen_ms, losfahren_ms, ...k } = r || {}; history.push({ role: 'assistant', content: m.content }, { role: 'user', content: `Ergebnis von ${T.name}: ${JSON.stringify(k).slice(0, 4000)}\nAntworte jetzt dem Boss.` }); continue; }
        const { text: roh, szene } = directive(m.content), rein = sprechbar(roh), content = plan && (geraten(rein, plan) || rein.length > 420) ? planSatz(plan) : rein || 'Ich habe dazu gerade keine Antwort, Boss.';
        history.push({ role: 'assistant', content });
        api.mark('chat', 'LIVE', d.quelle || 'Sprachmodell');
        if (szene && (szene.type !== 'flug' || willSehen(text))) bus.emit('ai:szene', szene);
        bus.emit('ai:message', { role: 'assistant', content, source: d.quelle || null });
        bus.emit('ai:exchange', { frage: text, antwort: content });
        setState('idle');
        return content;
      }
    } catch (e) {
      if (plan && e.code !== 'STOP') { const content = planSatz(plan); history.push({ role: 'assistant', content }); bus.emit('ai:message', { role: 'assistant', content, local: true }); setState('idle'); return content; }
      history.length = mark0;   /* fehlgeschlagene Runde nicht im Verlauf behalten */
      if (e.code === 'STOP') { bus.emit('ai:message', { role: 'assistant', content: 'Not-Aus ist aktiv, Boss. Ich sende nichts, bis du mich wieder freigibst.', local: true }); setState('idle'); return null; }
      api.mark('chat', e.code === 'CIRCUIT' ? 'OFFLINE' : e.code === 403 ? 'NICHT EINGERICHTET' : 'OFFLINE', e.message);
      const msg = e.code === 403 ? 'Das Backend nimmt Anfragen nur von der freigegebenen JARVIS-Adresse an.' : `Ich erreiche mein Sprachmodell gerade nicht (${e.message}). Alles andere funktioniert weiter.`;
      bus.emit('ai:message', { role: 'assistant', content: msg, error: true });
      setState('error'); setTimeout(() => setState('idle'), 2500);
      return null;
    } finally { busy = false; }
  }
  return { zeige(url) { foto = url ? { url, am: Date.now() } : null; }, sieht: () => !!sicht(), send, busy: () => busy, history: () => history.slice() };
}
