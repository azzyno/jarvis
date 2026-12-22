/* WACHEN: JARVIS beobachtet Kurse selbst und meldet sich. Läuft, solange JARVIS offen ist, höchstens alle zehn Minuten eine Abfrage.
   Nur beobachten und melden: kein Handel, keine Order. */
import { symbol } from './live.js';
const nf = x => x.toLocaleString('de-CH', { maximumFractionDigits: x > 1000 ? 0 : 2 });
export function createWachen({ store, bus, live, stopped = () => false, now = () => Date.now() }) {
  let list = (store.read('wachen') || []).filter(w => w && w.sym); const save = () => { store.write('wachen', list); bus.emit('wachen', list); };
  /** reine Prüfung eines Kurses gegen eine Wache */
  const hit = (w, k) => (w.wert != null ? (w.ueber ? k.kurs > w.wert : k.kurs < w.wert) : Math.abs(k.pct || 0) >= 3);
  async function check() { if (stopped() || !list.length || document.hidden) return; for (const w of list) { if (now() - (w.gesehen || 0) < 6e5) continue; w.gesehen = now(); try { const r = await live.quotes(w.sym), k = r.kurse.find(x => x.kurs != null); if (!k) continue; w.kurs = k.kurs; const h = hit(w, k); if (h && !w.an) { w.an = true; w.neu = `${w.name} steht bei ${nf(k.kurs)}${k.w ? ' ' + k.w : ''}${w.wert != null ? `, also ${w.ueber ? 'über' : 'unter'} ${nf(w.wert)}` : `, ${k.pct > 0 ? 'plus' : 'minus'} ${Math.abs(k.pct).toFixed(1).replace('.', ',')} Prozent heute`}.`; bus.emit('wache:meldet', w); } else if (!h) { w.an = false; w.neu = null; } } catch (e) { w.fehler = e.message; } } save(); }
  const t = setInterval(check, 6e4);
  return { list: () => list, hit, check, add({ was, ueber, wert }) { const sym = symbol(was); if (!sym) return null; const name = was.replace(/\bkurs\b|\baktie\b/gi, '').trim().replace(/^./, c => c.toUpperCase()) || sym; list = list.filter(w => !(w.sym === sym && w.wert === wert)); const w = { id: 'w' + now().toString(36), sym, name, ueber, wert, am: now() }; list.push(w); list = list.slice(-12); save(); check(); return w; }, remove(id) { list = list.filter(w => w.id !== id); save(); }, stop: () => clearInterval(t) };
}
