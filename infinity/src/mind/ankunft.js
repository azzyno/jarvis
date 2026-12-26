/* ANKUNFT · Was JARVIS beim Öffnen sagt: Gruss und das Wichtigste, nichts Erfundenes. Rein, unit-getestet. */
export const gruss = h => (h >= 4 && h < 11 ? 'Guten Morgen, Boss.' : h < 17 && h >= 11 ? 'Guten Tag, Boss.' : h >= 17 && h < 22 ? 'Guten Abend, Boss.' : 'Du bist spät dran, Boss.');
const kurz = (t, n = 110) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n), k = c.lastIndexOf(' '); return c.slice(0, k > 40 ? k : n).replace(/[,;:.–-]+$/, '') + ' …'; };
const erster = t => (String(t).match(/^.*?[a-zäöüß)\]«»"0-9][.!?](?=\s+[A-ZÄÖÜ«"0-9]|$)/) || [t])[0];
const RANG = { termine: 1, weg: 2, aufgaben: 3, projekte: 4, agenten: 5, wetter: 6, welt: 7, maerkte: 8 };
/** teile: Abschnitte aus Server-Sendung oder lokalem Briefing, befunde: was die Agenten gefunden haben. Höchstens fünf Zeilen, Dringendes zuerst, Nichtssagendes fällt weg */
export function ankunft({ teile = [], befunde = [], jetzt = new Date() }) {
  const Z = [], leer = /^(?:keine offenen aufgaben|heute kein(?:e)? (?:fester )?termin)/i, fehlt = []; const D = befunde.filter(b => b && b.titel);
  if (D.length) Z.push({ id: 'befund', titel: D.length === 1 ? 'Braucht dich' : `${D.length} Dinge brauchen dich`, text: kurz(D[0].titel), ganz: D.slice(0, 3).map(b => b.titel).join('. ') + '.', to: '#/agenten', r: 0 });
  for (const p of teile) { if (!p || !p.text) continue; if (p.status === 'OFFLINE' || /nicht erreichbar/.test(p.text)) { fehlt.push(p.titel); continue; } if (leer.test(p.text) && !/Als Nächstes|Ohne Termin/.test(p.text)) continue; const t = p.id === 'welt' || p.id === 'aufgaben' || p.id === 'termine' ? erster(p.text) : p.text; Z.push({ id: p.id, titel: p.titel, text: kurz(t), ganz: p.text, r: RANG[p.id] ?? 6 }); }
  return { gruss: gruss(jetzt.getHours()), datum: jetzt.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }), zeilen: Z.sort((a, b) => a.r - b.r).slice(0, 5), fehlt };
}
