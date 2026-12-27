/* Eigene Zentralen: NEXORA (Agentur) und Xwîn Serîno (Musik). Streng getrennte Listen, nur auf diesem Gerät.
   Summen kommen ausschliesslich aus deinen Einträgen. */
export const KINDS = {
  nexora: { name: 'NEXORA', eyebrow: 'Digitalagentur', title: 'Aufträge', item: 'Auftrag', date: 'Frist', money: true, steps: ['Anfrage', 'Offerte', 'In Arbeit', 'Geliefert', 'Bezahlt'], end: 'Bezahlt', ph: 'Website für …', ask: i => `Entwirf für meine Agentur NEXORA eine kurze, klare Offerte auf Deutsch. Auftrag: ${i.name}${i.betrag ? `, Preis CHF ${i.betrag}` : ''}${i.termin ? `, Frist ${i.termin}` : ''}. Erfinde keine Referenzen.`, askText: 'Offerte entwerfen' },
  musik: { name: 'Xwîn Serîno', eyebrow: 'Musik', title: 'Songs', item: 'Song', date: 'Release', steps: ['Idee', 'Text', 'Aufnahme', 'Mix', 'Cover', 'Eingereicht', 'Veröffentlicht'], end: 'Veröffentlicht', ph: 'Arbeitstitel', ask: i => `Gib mir drei konkrete kreative Ideen für meinen Song «${i.name}» als Künstler Xwîn Serîno: Thema, Bildwelt, Hook-Richtung. Kurz und ohne Klischees.`, askText: 'Ideen holen' },
};
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const daysTo = (s, now = new Date()) => (s ? Math.round((day(s) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5) : null);
export const inDays = n => (n === 0 ? 'heute' : n === 1 ? 'morgen' : n > 1 ? `in ${n} Tagen` : n === -1 ? 'seit gestern überfällig' : `seit ${-n} Tagen überfällig`);

export function createVentures({ store, bus, now = () => new Date() }) {
  const read = k => (store.read('zentrale-' + k) || []).filter(i => i && typeof i.name === 'string' && KINDS[k].steps.concat('Ausgabe').includes(i.schritt));
  const data = Object.fromEntries(Object.keys(KINDS).map(k => [k, read(k)])), save = k => { store.write('zentrale-' + k, data[k]); bus.emit('zentrale', k); };
  const api = {
    alle: () => Object.keys(KINDS).flatMap(k => data[k].map(i => ({ ...i, k }))), setze(l) { for (const k of Object.keys(KINDS)) { data[k] = l.filter(i => i && i.k === k && typeof i.name === 'string' && KINDS[k].steps.concat('Ausgabe').includes(i.schritt)).map(({ k: _, ...i }) => i); save(k); } },
    list: k => [...data[k]].sort((a, b) => (a.schritt === KINDS[k].end) - (b.schritt === KINDS[k].end) || (a.termin || '9').localeCompare(b.termin || '9') || b.am - a.am),
    add(k, { name, betrag = 0, termin = '', ausgabe = false }) { name = String(name || '').trim().slice(0, 80); if (!name) return null; const i = { id: k[0] + Date.now().toString(36) + data[k].length, name, betrag: Math.max(0, Math.min(1e8, +betrag || 0)), termin: /^\d{4}-\d\d-\d\d$/.test(termin) ? termin : '', schritt: ausgabe && KINDS[k].money ? 'Ausgabe' : KINDS[k].steps[0], am: Date.now() }; data[k].push(i); save(k); return i; },
    step(k, id, schritt) { const i = data[k].find(x => x.id === id); if (!i || !KINDS[k].steps.includes(schritt)) return; i.schritt = schritt; save(k); },
    aendere(k, id, { termin, betrag }) { const i = data[k].find(x => x.id === id); if (!i) return; if (/^\d{4}-\d\d-\d\d$/.test(termin || '')) i.termin = termin; if (+betrag > 0 && KINDS[k].money) i.betrag = Math.min(1e8, +betrag); save(k); },
    rechnung(id, r) { const i = data.nexora.find(x => x.id === id); if (!i) return; i.rechnung = r; if (r.an) i.kunde = r.an; if (r.total > 0) i.betrag = r.total; if (['Anfrage', 'Offerte', 'In Arbeit'].includes(i.schritt)) i.schritt = 'Geliefert'; save('nexora'); },
    remove(k, id) { const i = data[k].find(x => x.id === id); data[k] = data[k].filter(x => x.id !== id); save(k); return i; },
    restore(k, i) { if (i) { data[k].push(i); save(k); } },
    sums(k) { const K = KINDS[k], sum = f => data[k].filter(f).reduce((a, i) => a + i.betrag, 0), live = data[k].filter(i => i.schritt !== K.end && i.schritt !== 'Ausgabe'), next = live.filter(i => i.termin).sort((a, b) => a.termin.localeCompare(b.termin))[0] || null;
      const paid = K.money ? sum(i => i.schritt === K.end) : 0, cost = K.money ? sum(i => i.schritt === 'Ausgabe') : 0; return { offen: live.length, fertig: data[k].filter(i => i.schritt === K.end).length, ausstehend: K.money ? live.reduce((a, i) => a + i.betrag, 0) : 0, bezahlt: paid, ausgaben: cost, gewinn: paid - cost, next }; },
    /** Fristen der nächsten Tage für das Briefing */
    due(n = 7) { return Object.keys(KINDS).flatMap(k => data[k].filter(i => i.termin && i.schritt !== KINDS[k].end && i.schritt !== 'Ausgabe' && daysTo(i.termin, now()) <= n).map(i => ({ ...i, kind: k, tage: daysTo(i.termin, now()) }))).sort((a, b) => a.tage - b.tage); },
    context(q) { return Object.keys(KINDS).filter(k => (k === 'nexora' ? /nexora|agentur|auftr[aä]g|kunde|offerte/i : /xw[iî]n|azzyno|song|musik|release/i).test(q) && data[k].length).map(k => `${KINDS[k].name}: ` + api.list(k).slice(0, 8).map(i => `${i.name} (${i.schritt}${i.termin ? ', ' + KINDS[k].date + ' ' + i.termin : ''}${i.betrag ? ', CHF ' + i.betrag : ''})`).join('; ')).join('\n'); },
  };
  return api;
}
