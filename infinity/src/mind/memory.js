/* Gedächtnis und Aufgaben – nur auf diesem Gerät (inf:*), einsehbar und löschbar.
   Merken nur mit Zustimmung. Passwörter, PINs, Karten- und Kontonummern werden nie gespeichert. */
export const words = s => [...new Set(String(s).toLowerCase().match(/[a-zäöüß0-9]{3,}/g) || [])].filter(w => !STOP.has(w));
const STOP = new Set('der die das und ist mein meine meinen ich bin hat habe wie was wer wann welche welcher mir mich dir dich ein eine einen einem für von mit auf aus über dass nicht noch sind war wird werden kann kannst heute bitte'.split(' '));
export const secret = s => /passwor|passcode|\bpin\b|\btan\b|\bcvv?\b|kennwort|zugangscode|seed ?phrase|private key|api.?key|\bCH\d{2}[ ]?[0-9A-Z]{4}/i.test(s) || /(?:\d[ -]?){13,}/.test(s);

/** Erst was der Bedeutung nach passt, dann was dieselben Wörter hat */
export const vereint = (nah, wort, n) => [...new Set([...(nah || []), ...wort])].slice(0, n);
export function createMemory({ store, bus, now = () => Date.now(), sinn = () => null }) {
  let facts = (store.read('fakten') || []).filter(f => f && typeof f.text === 'string');
  const save = () => { store.write('fakten', facts); bus.emit('fakten', facts); };
  return {
    list: () => facts,
    save(text, kategorie = 'Sonstiges') {
      text = String(text || '').trim().slice(0, 300); if (!text) return { ok: false, grund: 'leer' };
      if (!store.settings().memoryConsent) return { ok: false, grund: 'zustimmung' };
      if (secret(text)) return { ok: false, grund: 'geheim' };
      if (!facts.some(f => f.text.toLowerCase() === text.toLowerCase())) { facts = [{ id: 'f' + now().toString(36) + facts.length, text, kategorie: String(kategorie).slice(0, 30), am: now() }, ...facts].slice(0, 300); save(); }
      return { ok: true };
    },
    /** passende Fakten zu einer Frage, beste zuerst */
    find(q, n = 5) { if (!store.settings().memoryConsent) return []; const w = words(q), S = sinn(), nah = S && S.treffer(q, 'fakt', facts, f => f.text, n); return vereint(nah, facts.map(f => { const fw = words(f.text + ' ' + f.kategorie); return { f, s: w.filter(x => fw.some(y => y === x || (x.length > 4 && y.length > 4 && (y.startsWith(x) || x.startsWith(y))))).length }; }).filter(x => x.s).sort((a, b) => b.s - a.s || b.f.am - a.f.am).slice(0, n).map(x => x.f), n); },
    setze(l) { facts = l.filter(f => f && typeof f.text === 'string').slice(0, 300); save(); },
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
