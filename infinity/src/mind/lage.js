/* LAGE: JARVIS schaut selbst, was der Boss wissen sollte, und verknüpft dafür seine Daten. Nur echte Daten, nichts wird ergänzt.
   Rein, unit-getestet. prio: höher = wichtiger. */
import { readDate } from './forge.js';
import { inDays } from './ventures.js';
const OUT = /\b(einkauf|spazier|jogg|velo|fahrrad|grill|wander|garten|training draussen|termin|coiffeur|post|treffen|dreh|shooting|abholen|liefern|fahren|auto)/i, D = 864e5;
const clock = t => new Date(t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
export function lage({ wx = null, tasks = [], due = [], facts = [], wachen = [], now = new Date() } = {}) {
  const out = [], n = now.getTime(), st = (wx && wx.stunden || []).slice(0, 14), wet = st.find(s => (s.regen_prozent ?? 0) >= 60), end = new Date(now); end.setHours(23, 59, 59, 0);
  const past = tasks.filter(t => t.um && t.um < n && !t.ok); if (past.length) out.push({ prio: 9, ort: '#/welt/alltag', text: past.length === 1 ? `Offen geblieben: ${past[0].text}.` : `${past.length} Aufgaben sind offen geblieben, zuerst ${past[0].text}.` });
  const heute = tasks.filter(t => t.um && t.um >= n && t.um <= end.getTime() && !t.ok).sort((a, b) => a.um - b.um);
  if (heute.length) { const a = heute[0], h = new Date(a.um).getHours(), s = st.find(x => parseInt(x.zeit) === h), nass = s && (s.regen_prozent ?? 0) >= 50 && OUT.test(a.text); out.push({ prio: nass ? 8.5 : 7, ort: nass ? 'wetter' : '#/welt/alltag', text: `Um ${clock(a.um)}: ${a.text}.${nass ? ` Dann regnet es wahrscheinlich, ${s.regen_prozent} Prozent.` : ''}` }); }
  for (const d of due.slice(0, 2)) if (d.tage <= 3) out.push({ prio: d.tage < 0 ? 8.8 : 8 - d.tage * .5, ort: d.kind === 'nexora' ? '#/welt/nexora' : '#/welt/musik', text: `${d.name} ist ${inDays(d.tage)}${d.tage < 0 ? '' : ' fällig'}, Stand: ${d.schritt}.` });
  for (const w of wachen) if (w.neu) out.push({ prio: 9.5, ort: '#/welt/finanzen', text: w.neu });
  /* Daten in Notizen: Geburtstage, Prüfungen, Abgaben. Jährlich, darum zählt nur Tag und Monat. */
  for (const f of facts) { const s = readDate(f.text.toLowerCase(), now); if (!s) continue; const [, m, d] = s.split('-').map(Number); let t = new Date(now.getFullYear(), m - 1, d); if (t.getTime() < n - D) t = new Date(now.getFullYear() + 1, m - 1, d); const q = Math.round((t.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / D); if (q >= 0 && q <= 7) out.push({ prio: 7.5 - q * .3, ort: '#/gedaechtnis', text: `${q === 0 ? 'Heute' : q === 1 ? 'Morgen' : `In ${q} Tagen`}: ${f.text.replace(/[.!]+$/, '')}.` }); }
  if (wx && wx._status === 'LIVE') { const t = st.map(s => s.temp).filter(x => x != null), min = t.length ? Math.min(...t) : 99, now0 = wx.jetzt || {}; const nassJetzt = /regen|schnee|schauer/i.test(now0.wetter || ''); if (wet && !nassJetzt) out.push({ prio: 5, ort: 'wetter', text: `${/schnee/i.test(wet.wetter || '') ? 'Schnee' : 'Regen'} ab etwa ${parseInt(wet.zeit)} Uhr.${min <= 0 ? ' Nachher kann es glatt werden.' : ''}` }); else if (min <= -1 && now.getHours() >= 16) out.push({ prio: 4.5, ort: 'wetter', text: `In der Nacht bis ${Math.round(min)} Grad. Scheiben kratzen einplanen.` }); }
  return out.sort((a, b) => b.prio - a.prio);
}
