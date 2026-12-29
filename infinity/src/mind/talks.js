/* Frühere Gespräche: Frage und Kern der Antwort, nur mit Zustimmung und nur auf diesem Gerät. Einsehbar, löschbar.
   So kann JARVIS später daran anknüpfen; passende Stellen gehen mit der neuen Frage ans Sprachmodell. */
import { secret, words, vereint } from './memory.js';
const DAY = 864e5, day0 = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export const ago = (t, now) => { const n = Math.round((day0(now) - day0(t)) / DAY); return n === 0 ? 'heute' : n === 1 ? 'gestern' : n < 7 ? `vor ${n} Tagen` : new Date(t).toLocaleDateString('de-CH', { day: 'numeric', month: 'long' }); };
/** Kern der Antwort: die ersten Sätze, höchstens n Zeichen */
export const gist = (s, n = 220) => { let o = ''; for (const x of String(s).replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*\s*/g) || []) { if (o && (o + x).length > n) break; o += x; } return o.trim().slice(0, n); };
export const alsText = x => x.f + ' ' + x.a;
export function createTalks({ store, bus, now = () => Date.now(), sinn = () => null }) {
  let list = (store.read('gespraeche') || []).filter(x => x && typeof x.f === 'string'); const save = () => { store.write('gespraeche', list); bus.emit('gespraeche', list); };
  return {
    list: () => list, setze(l) { list = l.filter(x => x && typeof x.f === 'string').slice(0, 400); save(); },
    add(frage, antwort) { if (!store.settings().memoryConsent) return false; const f = String(frage || '').trim().slice(0, 200), a = gist(antwort); if (f.length < 8 || !a || secret(f) || secret(a)) return false; list = [{ id: 'g' + now().toString(36) + (list.length % 1000), f, a, am: now() }, ...list].slice(0, 400); save(); return true; },
    /** passende Stellen; neuere zählen bei Gleichstand mehr. Das laufende Gespräch (10 Minuten) kennt das Modell schon. */
    find(q, n = 3) { if (!store.settings().memoryConsent) return []; const w = words(q), alt = list.filter(x => now() - x.am > 6e5), S = sinn(), nah = S && S.treffer(q, 'gespraech', alt, alsText, 2); if (!w.length) return nah || []; return vereint(nah, alt.map(x => { const y = words(x.f + ' ' + x.a); return { x, s: w.filter(a => y.some(b => b === a || (a.length > 4 && b.length > 4 && (b.startsWith(a) || a.startsWith(b))))).length }; }).filter(r => r.s >= Math.min(2, w.length)).sort((a, b) => b.s - a.s || b.x.am - a.x.am).slice(0, n).map(r => r.x), n); },
    /** Zusammenfassung ohne Sprachmodell */
    recap(tage = null) { const l = list.filter(x => tage == null || Math.round((day0(now()) - day0(x.am)) / DAY) === tage).slice(0, 4); if (!l.length) return null; const by = {}; l.forEach(x => (by[ago(x.am, now())] ??= []).push('«' + x.f.replace(/[?.!]+$/, '') + '»')); return Object.entries(by).map(([k, v]) => `${k[0].toUpperCase() + k.slice(1)} ging es um ${v.join(', ').replace(/, ([^,]*)$/, ' und $1')}.`).join(' '); },
    remove(id) { list = list.filter(x => x.id !== id); save(); }, clear() { list = []; save(); },
  };
}
