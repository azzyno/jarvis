/* Wissensnetz aus dem echten Zustand: Fähigkeiten, Schnittstellen, Aufgaben, Notizen, Module, Aufträge, Songs.
   Reine Funktion, unit-getestet. Knoten ohne Grundlage gibt es nicht. */
const OWNER = { chat: 'ki', weather: 'wetter', news: 'livedaten', quotes: 'livedaten', search: 'livedaten', route: 'livedaten', tts: 'stimme', memory: 'gedächtnis' };
const NAMES = { stimme: 'Stimme', wetter: 'Wetter', gedächtnis: 'Gedächtnis', aufgaben: 'Aufgaben', schmiede: 'Schmiede', livedaten: 'Livedaten', ki: 'Denken', raum: 'Raum', zentralen: 'Zentralen' };
const cut = (s, n = 26) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const words = s => new Set((String(s).toLowerCase().match(/[a-zäöüß0-9]{4,}/g) || []).filter(w => !/^(mein|meine|meinen|einen|eine|nicht|habe|sind|wird|immer|gern|mag)$/.test(w)));
export function buildGraph({ modules = [], ifaces = [], tasks = [], facts = [], forge = [], ventures = {} }) {
  const nodes = [{ id: 'core', label: 'JARVIS', kind: 'core', state: 'ok', ring: 0 }], edges = [], has = new Set(['core']);
  const add = (n, to) => { nodes.push(n); has.add(n.id); if (to && has.has(to)) edges.push([to, n.id]); };
  modules.forEach(m => add({ id: 'm:' + m.name, label: NAMES[m.name] || m.name, kind: 'module', ring: 1, state: m.state === 'bereit' ? 'ok' : m.state === 'ausgefallen' ? 'bad' : 'idle', info: m.error || (m.state === 'bereit' ? 'läuft' : m.state) }, 'core'));
  ifaces.forEach(f => { const o = 'm:' + (OWNER[f.id] || ''); add({ id: 'i:' + f.id, label: f.label, kind: 'iface', ring: 2, state: { LIVE: 'ok', VERZÖGERT: 'slow', ANMELDUNG: 'slow', OFFLINE: 'bad' }[f.status] || 'idle', info: f.detail, iface: f.id }, has.has(o) ? o : 'core'); });
  tasks.slice(0, 12).forEach(t => add({ id: 't:' + t.id, label: cut(t.text), kind: 'task', ring: 3, state: t.um && t.um < Date.now() ? 'slow' : 'ok', info: 'Offene Aufgabe' }, 'm:aufgaben'));
  facts.slice(0, 24).forEach(f => add({ id: 'f:' + f.id, label: cut(f.text), kind: 'fact', ring: 3, state: 'ok', info: f.kategorie || 'Notiz', full: f.text }, 'm:gedächtnis'));
  forge.slice(0, 10).forEach(m => add({ id: 'g:' + m.id, label: cut(m.titel), kind: 'forge', ring: 3, state: 'ok', info: 'Eigenes Werkzeug' }, 'm:schmiede'));
  Object.entries(ventures).forEach(([k, v]) => { if (!v.items.length) return; add({ id: 'v:' + k, label: v.name, kind: 'venture', ring: 2, state: 'ok', info: `${v.items.length} Einträge`, to: v.to }, 'm:zentralen'); v.items.slice(0, 10).forEach(i => add({ id: 'p:' + i.id, label: cut(i.name), kind: 'project', ring: 3, state: i.spät ? 'slow' : 'ok', info: i.schritt }, 'v:' + k)); });
  /* Zusammenhänge: gleiche Wörter in Notizen, Aufgaben, Aufträgen und Songs */
  const text = nodes.filter(n => ['fact', 'task', 'project'].includes(n.kind)).map(n => [n.id, words(n.full || n.label)]); const links = [];
  for (let a = 0; a < text.length; a++) for (let b = a + 1; b < text.length; b++) if ([...text[a][1]].some(w => text[b][1].has(w))) links.push([text[a][0], text[b][0]]);
  return { nodes, edges, links: links.slice(0, 60) };
}
