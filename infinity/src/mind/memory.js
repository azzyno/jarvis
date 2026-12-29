/* Gedächtnis und Aufgaben – nur auf diesem Gerät (inf:*), einsehbar und löschbar.
   Merken nur mit Zustimmung. Passwörter, PINs, Karten- und Kontonummern werden nie gespeichert. */
import { werte, widerspruch, gilt, FRUEHER } from './gewissheit.js';
export const words = s => [...new Set(String(s).toLowerCase().match(/[a-zäöüß0-9]{3,}/g) || [])].filter(w => !STOP.has(w));
const STOP = new Set('der die das und ist mein meine meinen ich bin hat habe wie was wer wann welche welcher mir mich dir dich ein eine einen einem für von mit auf aus über dass nicht noch sind war wird werden kann kannst heute bitte'.split(' '));
export const secret = s => /passwor|passcode|\bpin\b|\btan\b|\bcvv?\b|kennwort|zugangscode|seed ?phrase|private key|api.?key|\bCH\d{2}[ ]?[0-9A-Z]{4}/i.test(s) || /(?:\d[ -]?){13,}/.test(s);

/** Erst was der Bedeutung nach passt, dann was dieselben Wörter hat */
export const vereint = (nah, wort, n) => [...new Set([...(nah || []), ...wort])].slice(0, n);
export function createMemory({ store, bus, now = () => Date.now(), sinn = () => null, themen = () => [] }) {
  let facts = (store.read('fakten') || []).filter(f => f && typeof f.text === 'string');
  const save = () => { store.write('fakten', facts); bus.emit('fakten', facts); };
  return {
    list: () => facts,
    /** Merken. Steht schon etwas anderes über dieselbe Sache da, gilt: Sagt er «ab jetzt» oder «nicht mehr», ersetzt das Neue das Alte. Sonst bleibt beides offen, und JARVIS fragt genau einmal nach. */
    save(text, kategorie = 'Sonstiges') {
      text = String(text || '').trim().slice(0, 300); if (!text) return { ok: false, grund: 'leer' };
      if (!store.settings().memoryConsent) return { ok: false, grund: 'zustimmung' };
      if (secret(text)) return { ok: false, grund: 'geheim' };
      const t = now(), da = facts.find(f => f.text.toLowerCase() === text.toLowerCase()); if (da && gilt(da, t)) return { ok: true, id: da.id };
      const S = sinn(), nah = S && S.treffer(text, 'fakt', facts, f => f.text, 4), w = widerspruch(text, facts, t, new Set((nah || []).map(f => f.id))), f = werte({ id: 'f' + t.toString(36) + facts.length, text, kategorie: String(kategorie).slice(0, 30), am: t }, t, themen());
      if (w && w.klar) { facts = facts.map(x => x.id === w.f.id ? { ...x, ersetzt: t, durch: f.id, streit: undefined } : x); f.statt = w.f.id; } else if (w) { f.streit = w.f.id; }
      facts = [f, ...facts].slice(0, 600); save(); return { ok: true, id: f.id, ...(w ? (w.klar ? { ersetzt: w.f.text } : { widerspruch: { neu: f.id, alt: w.f.id, text: w.f.text } }) : {}) };
    },
    /** Seine Antwort auf die Nachfrage: 'neu', 'alt' oder 'beide' */
    klaere(id, was) { const n = facts.find(f => f.id === id) || facts.find(f => f.streit); if (!n || !n.streit) return null; const alt = facts.find(f => f.id === n.streit), t = now(); if (was === 'alt') facts = facts.map(f => f.id === n.id ? { ...f, ersetzt: t, durch: alt && alt.id, streit: undefined } : f); else facts = facts.map(f => f.id === n.id ? { ...f, streit: undefined, ...(was === 'neu' && alt ? { statt: alt.id } : {}) } : was === 'neu' && alt && f.id === alt.id ? { ...f, ersetzt: t, durch: n.id } : f); save(); return { gilt: was === 'alt' ? (alt || {}).text : n.text, beide: was === 'beide' }; },
    offen: () => { const n = facts.find(f => f.streit); return n ? { neu: n, alt: facts.find(f => f.id === n.streit) } : null; },
    aktuell: () => facts.filter(f => gilt(f, now())),
    /** passende Fakten zu einer Frage, beste zuerst */
    find(q, n = 5) { if (!store.settings().memoryConsent) return []; const t = now(), L = FRUEHER.test(q) ? facts : facts.filter(f => gilt(f, t)), w = words(q), S = sinn(), nah = S && S.treffer(q, 'fakt', L, f => f.text, n), sache = L.filter(f => (f.zu || []).some(z => String(q).toLowerCase().includes(z.toLowerCase())) && f.art === 'entscheid').slice(0, 2); return vereint([...sache, ...(nah || [])], L.map(f => { const fw = words(f.text + ' ' + f.kategorie); return { f, s: w.filter(x => fw.some(y => y === x || (x.length > 4 && y.length > 4 && (y.startsWith(x) || x.startsWith(y))))).length }; }).filter(x => x.s).sort((a, b) => b.s - a.s || b.f.am - a.f.am).slice(0, n).map(x => x.f), n); },
    setze(l) { facts = l.filter(f => f && typeof f.text === 'string').slice(0, 600); save(); },
    remove(id) { facts = facts.filter(f => f.id !== id); save(); },
    clear() { facts = []; save(); },
  };
}

export function createTasks({ store, bus, now = () => Date.now() }) {
  let items = (store.read('aufgaben') || []).filter(t => t && t.text);
  const save = () => { store.write('aufgaben', items); bus.emit('aufgaben', items); };
  return {
    list: () => [...items].sort((a, b) => a.ok - b.ok || (a.um || 9e15) - (b.um || 9e15) || a.am - b.am),
    open: () => items.filter(t => !t.ok),
    add(text, um = null) { const t = { id: 'a' + now().toString(36) + items.length, text: String(text).trim().slice(0, 200), um, ok: false, am: now(), gemeldet: false }; items.push(t); save(); return t; },
    toggle(id) { const t = items.find(x => x.id === id); if (t) { t.ok = !t.ok; save(); } },
    alle: () => items, setze(l) { items = l.filter(t => t && t.text); save(); },
    remove(id) { items = items.filter(t => t.id !== id); save(); },
    /** fällige, noch nicht gemeldete Erinnerungen – werden dabei als gemeldet markiert */
    due() { const d = items.filter(t => !t.ok && t.um && t.um <= now() && !t.gemeldet); if (d.length) { d.forEach(t => { t.gemeldet = true; }); save(); } return d; },
  };
}
