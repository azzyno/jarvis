/* KI-Schicht: Gespräch mit dem bestehenden Sprachmodell-Endpunkt (/api/chat).
   Das Modell entscheidet selbst, welche Werkzeuge es braucht; ausgeführt werden sie hier im Client.
   Nicht angebundene Werkzeuge antworten ehrlich mit «noch nicht angebunden».
   Gesprächsverlauf nur im Arbeitsspeicher; dauerhaft merkt sich JARVIS nur, was im Gedächtnis steht. */

import { directive, sprechbar } from '../mind/regie.js';
import { vertraulich } from '../mind/vertraulich.js';
import { tun, planFrage, planSatz, geraten, abfahrtFrage, willSehen } from '../mind/werkzeuge.js';
const MAX_TOOL_ROUNDS = 6;

export function createAI({ api, bus, log, tools, control = null, context = () => '', vorab = null, geraet = null, konto = null, lagebild = () => ({}), store = null }) {
  let seq = 0;
  /* Kurdisch oder gemischt gesprochen: Die reinen Laute gehen als zweite Lesart mit, damit der Sinn aus beiden erschlossen wird */
  let laut = null; bus.on('voice:laut', l => { laut = l; }); const lesart = text => { const l = laut; laut = null; if (!l || Date.now() - l.am > 6000) return null; const L = [text, ...(l.lesarten || []), ...(l.laut ? [l.laut] : [])].filter((x, k, A) => x && A.indexOf(x) === k); return L.length > 1 ? { lesarten: L.slice(0, 8), gemischt: !!l.gemischt } : null; };
  const history = [];
  let frage = '', vorne = null, zaehler = 0; const laufend = new Set();   /* mehrere Fragen gleichzeitig: Die neueste ist vorne, ältere arbeiten nebenher weiter */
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
  async function server(text, lauf) {
    if (!kann() || control && control.level() < 2) return null; if (vorab) await vorab(text).catch(() => {}); const auth = !!(konto && konto.an()), L = lagebild(), ge = lesart(text); lauf.lesarten = ge ? ge.lesarten : [];
    const H = history.filter(m => (m.role === 'user' || m.role === 'assistant') && m.content).slice(-14).map(m => ({ role: m.role, content: m.content }));
    try { const d = await api.strom('chat', 'os?a=denk', { auth, signal: lauf.ac.signal, was: e => ereignis(e, lauf), body: { strom: true, messages: H, kontext: context(text, true), ...(ge ? { gehoer: ge } : {}), ...L, ...(sicht() ? { bild: sicht() } : {}) }, timeout: 60000 }); if (typeof d.text !== 'string') { setze(false); return null; } setze(true); return d; }
    catch (e) { if (e.code === 400 && /unbekannte Aktion/i.test(e.message) || e.code === 401 && /Bitte anmelden|einrichten/i.test(e.message + JSON.stringify(e.data || {}))) { setze(false); return null; } if (e.code === 401 && store) { store.setSession(null); bus.emit('konto'); } if (e.code === 'STOP' || e.code === 'ABGELOEST') throw e; log.warn('denken', e.message); return null; }
  }
  /* Zwischenstände: Bilder und Bewegungen sofort, dazu ein kurzer Satz, wenn es länger dauert */
  const LANG = { recherche: ['Einen Moment, Boss, ich schaue nach.', 'Das schaue ich mir gleich an.', 'Das prüfe ich kurz für dich.'], seite_lesen: ['Ich lese das kurz für dich nach.'], nachrichten: ['Einen Moment, Boss, ich schaue nach.'], weltlage: ['Einen Moment, Boss, ich schaue nach.'], tag_planen: ['Das schaue ich mir gleich an.'], route: ['Das schaue ich mir gleich an.'], rechnen: ['Einen Moment, ich rechne das durch.'] }; let zuletztFuell = '';
  function sageZwischen(lauf, text) { if (lauf !== vorne || lauf.gesagt || lauf.fertig) return; lauf.gesagt = true; bus.emit('ai:zwischen', { text }); }
  function ereignis(e, lauf) { if (e.t === 'satz') { clearTimeout(lauf.uhr); lauf.saetze.push(e.text); if (lauf === vorne) { lauf.gesagt = true; bus.emit('ai:satz', { privat: vertraulich({ text: e.text, frage: lauf.text, werkzeuge: lauf.namen, erinnert: e.privat === true }), text: e.text, erster: lauf.saetze.length === 1, alles: lauf.saetze.join(' ') }); } return; } if (e.t === 'neu') { lauf.saetze = []; if (lauf === vorne) bus.emit('ai:neu'); return; } if (e.t === 'zwischen') { clearTimeout(lauf.uhr); return sageZwischen(lauf, e.text); } if (e.t === 'karte') { lauf.karten++; if (lauf === vorne) bus.emit('karte', e.x); else lauf.spaeter.push(['karte', e.x]); return; } if (e.t === 'aktion') { lauf.aktionen++; if (lauf === vorne || !/^(raum|ort)$/.test(e.x.art)) bus.emit('ai:aktion', e.x); return; }
    if (e.t === 'tut') { lauf.namen.push(e.n); const act = { id: 'w' + ++seq, kind: 'tool', name: e.n, label: String(e.n).replace(/_/g, ' ') }; bus.emit('act:start', act); lauf.akte.push(act); const F = LANG[e.n]; if (F && !lauf.gesagt && !lauf.uhr) lauf.uhr = setTimeout(() => { const L = F.filter(x => x !== zuletztFuell); zuletztFuell = L[Math.floor(Math.random() * L.length)] || F[0]; sageZwischen(lauf, zuletztFuell); }, 900); } }
  function aufraeumen(lauf) { lauf.fertig = true; clearTimeout(lauf.uhr); lauf.akte.forEach(a => bus.emit('act:end', { ...a, ok: true })); lauf.akte = []; laufend.delete(lauf); if (vorne === lauf) vorne = null; }
  /** ersetzt: Der Boss hat nach einer Pause weitergesprochen, die halbe Frage zählt nicht mehr */
  async function send(text, { ersetzt = false } = {}) {
    text = String(text || '').trim(); if (!text) return null;
    if (vorne && ersetzt) { vorne.ac.abort(); vorne = null; } else if (ersetzt) { const i = history.map(m => m.role).lastIndexOf('user'); if (i >= 0) history.splice(i); } if (laufend.size >= 3) { const a = [...laufend][0]; a.ac.abort(); laufend.delete(a); }
    const lauf = { nr: ++zaehler, text, ac: new AbortController(), karten: 0, aktionen: 0, akte: [], namen: [], spaeter: [], saetze: [], uhr: 0, gesagt: false, fertig: false }; laufend.add(lauf); vorne = lauf; frage = text; setState('thinking'); let plan = null;
    const eintrag = { role: 'user', content: text };
    history.push(eintrag);
    bus.emit('ai:message', { role: 'user', content: text });
    try {
      const g = await server(text, lauf); if (!g && sicht()) { foto = null; throw new Error('das Foto kann ich gerade nicht ansehen'); }
      if (g) { const nebenher = vorne !== lauf; aufraeumen(lauf); if (nebenher) return spaeterSagen(lauf, g); (g.karten || []).slice(lauf.karten).forEach(k => bus.emit('karte', k)); const { text: roh, szene } = directive(g.text), rein = sprechbar(roh), pk = (g.karten || []).find(k => k.art === 'tagesplan'), content = pk && (geraten(rein, pk.daten) || rein.length > 520) ? planSatz(pk.daten) : rein || 'Erledigt, Boss.'; const privat = vertraulich({ text: content, frage: text, werkzeuge: [...lauf.namen, ...(g.werkzeuge || [])], erinnert: g.privat === true }); if (privat) eintrag.privat = true; if (g.gehoert && g.gehoert !== text) eintrag.content = g.gehoert; history.push({ role: 'assistant', content, ...(privat ? { privat } : {}) }); api.mark('chat', 'LIVE', g.quelle || 'Sprachmodell'); if (szene && (szene.type !== 'flug' || willSehen(text))) bus.emit('ai:szene', szene); { /* schon gesprochene Sätze nicht wiederholen */ const vor = lauf.saetze.join(' '), rest = vor && content.startsWith(vor) ? content.slice(vor.length).trim() : null; bus.emit('ai:message', { role: 'assistant', content, privat, source: g.quelle || null, quellen: g.quellen || [], ...(g.gehoert ? { gehoert: g.gehoert, unsicher: g.gehoer_unsicher === true, lesarten: lauf.lesarten || [] } : {}), ...(rest !== null ? { rest } : {}) }); } (g.aktionen || []).slice(lauf.aktionen).forEach(a => bus.emit('ai:aktion', a)); bus.emit('ai:exchange', { frage: text, antwort: content }); setState('idle'); return content; }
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
      { const i = history.indexOf(eintrag); if (i >= 0) history.splice(i, 1); }   /* fehlgeschlagene Runde nicht im Verlauf behalten */
      if (e.code === 'ABGELOEST') return null; if (vorne !== lauf) { log.warn('nebenher', e.message); return null; }
      if (e.code === 'STOP') { bus.emit('ai:message', { role: 'assistant', content: 'Not-Aus ist aktiv, Boss. Ich sende nichts, bis du mich wieder freigibst.', local: true }); setState('idle'); return null; }
      api.mark('chat', e.code === 'CIRCUIT' ? 'OFFLINE' : e.code === 403 ? 'NICHT EINGERICHTET' : 'OFFLINE', e.message);
      const msg = e.code === 403 ? 'Das Backend nimmt Anfragen nur von der freigegebenen JARVIS-Adresse an.' : `Ich erreiche mein Sprachmodell gerade nicht (${e.message}). Alles andere funktioniert weiter.`;
      bus.emit('ai:message', { role: 'assistant', content: msg, error: true });
      setState('error'); setTimeout(() => setState('idle'), 2500);
      return null;
    } finally { aufraeumen(lauf); }
  }
  /* Antwort auf eine frühere Frage: wartet, bis gerade niemand spricht */
  const wartend = []; function spaeterSagen(lauf, g) { const rein = sprechbar(directive(g.text).text); if (!rein) return null; wartend.push({ lauf, rein, g, privat: vertraulich({ text: rein, frage: lauf.text, werkzeuge: [...lauf.namen, ...(g.werkzeuge || [])], erinnert: g.privat === true }) }); return rein; }
  setInterval(() => { if (!wartend.length || vorne || bus.ruhe && !bus.ruhe()) return; const { lauf, rein, g, privat } = wartend.shift(), kurz = lauf.text.length > 60 ? lauf.text.slice(0, 57).replace(/\s\S*$/, '') + ' …' : lauf.text.replace(/[?.!]+$/, ''), content = `Zu vorhin, «${kurz}»: ${rein}`; history.push({ role: 'assistant', content, ...(privat ? { privat } : {}) }); lauf.spaeter.forEach(([n, x]) => bus.emit(n, x)); bus.emit('ai:message', { role: 'assistant', content, privat, source: g.quelle || null, quellen: g.quellen || [] }); bus.emit('ai:exchange', { frage: lauf.text, antwort: rein }); }, 700);
  return { zeige(url) { foto = url ? { url, am: Date.now() } : null; }, sieht: () => !!sicht(), dazu(f, a) { history.push({ role: 'user', content: f }, { role: 'assistant', content: a }); }, send, busy: () => !!vorne, history: () => history.slice() };
}
