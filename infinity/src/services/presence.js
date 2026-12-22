/* Präsenz-Zustände – ausschliesslich aus echten Ereignissen abgeleitet. Nichts wird vorgetäuscht.
   Quelle → Zustand:
     Spracherkennung aktiv (voice:listening)            → Zuhören
     Gerätestimme spricht (voice:speaking)              → Sprechen (Wortgrenzen = Impulse)
     KI wartet auf Antwort (ai:state thinking)          → Nachdenken
     KI ruft Recherche-Werkzeug auf (ai:tools)          → Recherchieren
     KI führt sonstiges Werkzeug aus (ai:tools)         → Aufgabe ausführen
     Sprachmodell offline, keine Verbindung, Absturzschutz → Warnung
     60 s ohne Eingabe und nichts aktiv, oder Seite unsichtbar → Standby */

export const RESEARCH_TOOLS = new Set(['jarvis_news_search', 'jarvis_world_briefing', 'jarvis_explore', 'jarvis_market_lookup', 'jarvis_kurdistan', 'jarvis_memory_search', 'jarvis_vision', 'jarvis_weather', 'jarvis_satellites', 'jarvis_flights', 'jarvis_route', 'jarvis_day', 'jarvis_briefing']);
export const LABELS = { idle: 'Bereit', listen: 'Hört zu', speak: 'Spricht', think: 'Denkt nach', research: 'Recherchiert', task: 'Führt aus', warn: 'Warnung', standby: 'Standby' };
const ORDER = ['listen', 'speak', 'research', 'task', 'think', 'warn', 'standby'];

/** Reine Ableitung – getestet in tests/unit */
export function derive(f) {
  const s = { listen: !!f.listening, speak: !!f.speaking, think: !!f.thinking && !f.toolKind, research: f.toolKind === 'research', task: f.toolKind === 'task',
    warn: !!(f.offline || f.chatDown || f.safeMode), standby: !f.listening && !f.speaking && !f.thinking && !f.toolKind && (!!f.hidden || f.idleMs > 60000) };
  const primary = ORDER.find(k => s[k]) || 'idle';
  return { ...s, primary, label: LABELS[primary] + (primary === 'warn' && f.warnText ? ': ' + f.warnText : '') };
}

export function createPresence({ bus, guard, now = () => Date.now() }) {
  const f = { listening: false, speaking: false, thinking: false, toolKind: null, offline: !navigator.onLine, chatDown: false, safeMode: guard.safe, hidden: document.hidden, idleMs: 0, warnText: '' };
  let lastInput = now(), cur = derive(f);
  const warnText = () => (f.offline ? 'keine Internetverbindung' : f.chatDown ? 'Sprachmodell nicht erreichbar' : f.safeMode ? 'sicherer Modus nach Absturz' : '');
  function update() { f.idleMs = now() - lastInput; f.warnText = warnText(); const n = derive(f); if (JSON.stringify(n) !== JSON.stringify(cur)) { cur = n; document.body.dataset.presence = n.primary; bus.emit('presence', n); } }
  bus.on('ai:state', s => { f.thinking = s === 'thinking'; if (s !== 'thinking') f.toolKind = null; update(); });
  bus.on('ai:tools', names => { f.toolKind = (names || []).some(n => RESEARCH_TOOLS.has(n)) ? 'research' : 'task'; update(); });
  bus.on('ai:message', m => { if (m.local) return; f.toolKind = null; if (m.role === 'assistant') f.chatDown = !!m.error; update(); });
  bus.on('voice:listening', v => { f.listening = v; update(); });
  bus.on('voice:speaking', v => { f.speaking = v; update(); });
  addEventListener('online', () => { f.offline = false; update(); });
  addEventListener('offline', () => { f.offline = true; update(); });
  document.addEventListener('visibilitychange', () => { f.hidden = document.hidden; update(); });
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(t => addEventListener(t, () => { const was = cur.standby; lastInput = now(); if (was) update(); }, { passive: true }));
  setInterval(update, 5000).unref?.();
  document.body.dataset.presence = cur.primary;
  return { current: () => cur, update, facts: () => ({ ...f }) };
}
