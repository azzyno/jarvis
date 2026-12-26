/* Livedaten aus dem bestehenden Backend, gebündelt für Ansichten, Briefing und Sprachmodell.
   Kurzer Zwischenspeicher schont Kontingente. Fehlt etwas, steht das im Briefing – nichts wird ergänzt. */
import { inDays } from './ventures.js';
const SYM = { smi: '^SSMI', dax: '^GDAXI', nasdaq: '^IXIC', 's&p': '^GSPC', gold: 'GC=F', silber: 'SI=F', bitcoin: 'BTC-USD', ethereum: 'ETH-USD', dollar: 'CHF=X', euro: 'EURCHF=X', nvidia: 'NVDA', apple: 'AAPL', tesla: 'TSLA', microsoft: 'MSFT', amazon: 'AMZN', google: 'GOOGL', alphabet: 'GOOGL', meta: 'META', ubs: 'UBSG.SW', 'nestlé': 'NESN.SW', nestle: 'NESN.SW', novartis: 'NOVN.SW', roche: 'ROG.SW', swisscom: 'SCMN.SW', zurich: 'ZURN.SW', abb: 'ABBN.SW' };
export function symbol(q) { const t = String(q || '').trim(), k = Object.keys(SYM).find(k => t.toLowerCase().includes(k)); return k ? SYM[k] : /^[\^A-Z0-9.=-]{1,15}$/.test(t.toUpperCase()) && !/\s/.test(t) ? t.toUpperCase() : null; }
const pct = p => (p == null ? '' : `${p > 0 ? 'plus' : p < 0 ? 'minus' : ''} ${Math.abs(p).toFixed(1).replace('.', ',')} Prozent`.trim());

/** Deutsche Schlagzeilen vor fremdsprachigen, sonst bleibt die Reihenfolge */
export const deutschZuerst = L => { if (!L) return L; const d = t => /[äöüß]|\b(der|die|das|und|nach|mit|für|bei|im|ist|ein|eine|von|vor|auf|gegen|wegen|zum|zur|nicht|sich|aus)\b/i.test(t) && !/\b(the|and|of|with|after|says|for|to)\b/i.test(t) ? 0 : 1; return L.map((a, i) => [d(a.t || ''), i, a]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]); };

/** Reine Zusammenstellung des Briefings aus geprüften Teilen – unit-getestet */
export function compose({ wx, tasks = [], news, quotes, due = [], now = new Date() }) {
  const parts = [], day = now.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' });
  if (wx && wx.jetzt) { const d = (wx.tage || [])[0] || {}; parts.push({ id: 'wetter', titel: 'Wetter', status: wx._status || 'LIVE', text: `In ${(wx.ort && wx.ort.name) || 'Bern'} sind es ${Math.round(wx.jetzt.temp)} Grad, ${wx.jetzt.wetter}.` + (d.max != null ? ` Heute bis ${Math.round(d.max)} Grad` + (d.regen_prozent >= 40 ? `, Regenrisiko ${d.regen_prozent} Prozent.` : '.') : '') }); }
  else parts.push({ id: 'wetter', titel: 'Wetter', status: 'OFFLINE', text: 'Das Wetter ist gerade nicht erreichbar.' });
  const end = new Date(now); end.setHours(23, 59, 59); const today = tasks.filter(t => t.um && t.um <= end.getTime()), rest = tasks.filter(t => !t.um), next = tasks.filter(t => t.um > end.getTime()).sort((a, b) => a.um - b.um)[0];
  parts.push({ id: 'aufgaben', titel: 'Aufgaben', status: 'LIVE', text: today.length ? `Heute steht an: ${today.map(t => `${t.text} um ${new Date(t.um).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}`).join(', ')}.` : next || rest.length ? ['Heute kein fester Termin.', next && `Als Nächstes: ${next.text}, ${new Date(next.um).toLocaleString('de-CH', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}.`, rest.length && `Ohne Termin offen: ${rest.slice(0, 3).map(t => t.text).join(', ')}.`].filter(Boolean).join(' ') : 'Keine offenen Aufgaben.' });
  const k = quotes && (quotes.kurse || []).filter(q => q.kurs != null && q.pct != null); parts.push(k && k.length ? { id: 'maerkte', titel: 'Märkte', status: 'VERZÖGERT', text: k.slice(0, 3).map(q => `${q.n} ${pct(q.pct) || 'unverändert'}`).join(', ') + '.' } : { id: 'maerkte', titel: 'Märkte', status: 'OFFLINE', text: 'Kurse sind gerade nicht erreichbar.' });
  const n = news && deutschZuerst(news.headlines); parts.push(n && n.length ? { id: 'welt', titel: 'Weltlage', status: 'LIVE', text: n.slice(0, 3).map(a => `${a.t}${a.s ? ' (' + a.s + ')' : ''}`).join('. ') + '.' } : { id: 'welt', titel: 'Weltlage', status: 'OFFLINE', text: 'Nachrichten sind gerade nicht erreichbar.' });
  if (due.length) parts.splice(2, 0, { id: 'projekte', titel: 'Fristen', status: 'LIVE', text: due.slice(0, 4).map(d => `${d.name} ${inDays(d.tage)}`).join(', ') + '.' });
  return { tag: day, parts, text: `Heute ist ${day}. ` + parts.map(p => p.text).join(' ') };
}

export function createLive({ api, weather, tasks, ventures = null, now = () => Date.now() }) {
  const cache = new Map();
  async function cached(key, ms, id, path, opt) { const c = cache.get(key); if (c && now() - c.at < ms) return c.d; const d = await api.call(id, path, opt); api.mark(id, id === 'quotes' ? 'VERZÖGERT' : 'LIVE', d.quelle ? String(d.quelle).slice(0, 80) : 'Antwort erhalten'); cache.set(key, { at: now(), d }); if (cache.size > 30) cache.delete(cache.keys().next().value); return d; }
  const live = {
    async news() { const d = await cached('news', 10 * 60e3, 'news', 'news', { timeout: 25000 }); if (!Array.isArray(d.headlines)) throw new Error('unbekannte Antwort'); return d; },
    async search(q) { q = String(q || '').trim().slice(0, 120); if (!q) throw new Error('Thema fehlt'); const d = await cached('s:' + q.toLowerCase(), 5 * 60e3, 'search', 'search?q=' + encodeURIComponent(q), { timeout: 20000 }); if (!Array.isArray(d.artikel)) throw new Error('unbekannte Antwort'); return d; },
    async quotes(q) { let p = 'quotes'; if (q) { const s = symbol(q); if (!s) throw new Error(`Zu «${q}» kenne ich kein Kürzel`); p += '?s=' + encodeURIComponent(s); } const d = await cached(p, 60e3, 'quotes', p); if (!Array.isArray(d.kurse)) throw new Error('unbekannte Antwort'); return d; },
    async route(ziel, start) { if (!ziel) throw new Error('Ziel fehlt'); const d = await api.call('route', `route?to=${encodeURIComponent(ziel)}${start ? '&from=' + encodeURIComponent(start) : ''}`, { timeout: 20000, retry: false }); api.mark('route', 'LIVE', 'Antwort erhalten'); return JSON.parse(JSON.stringify({ status: 'LIVE', ...d }, (k, v) => (k === 'geometry' || k === 'geometrie' || k === 'linie' || (Array.isArray(v) && v.length > 12) ? undefined : v))); },
    async briefing() { const ok = p => p.then(v => v, () => null); const [wx, news, quotes] = await Promise.all([weather ? ok(weather.get()) : null, ok(live.news()), ok(live.quotes())]); return compose({ wx, news, quotes, tasks: tasks ? tasks.open() : [], due: ventures ? ventures.due() : [], now: new Date(now()) }); },
  };
  return live;
}
