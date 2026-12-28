/* Echte Aufnahmen eines Ortes. Quelle: Wikimedia Commons, bevorzugt Bilder, die dort als Qualitätsbild oder exzellentes Bild geprüft wurden. Hinaus geht nur die Koordinate des betrachteten Ortes. */
const API = 'https://commons.wikimedia.org/w/api.php', FELDER = 'LicenseShortName|LicenseUrl|Artist|DateTimeOriginal|Assessments|ImageDescription';
const WEG = /\b(map|plan|karte|coat of arms|wappen|logo|inscription|inschrift|vitra\w*|stained|window|fenster|interior|interieur|innen\w*|sign|schild|plaque|tafel|relief|detail\w*|clock\b.*close|coin|model|modell|diagram|portrait|event|demo\w*|bus(?:se|heck)?|autobus|postauto|bernmobil|citaro|solaris|gelenkbus|werbung|reklame|heck|rbs|bls|sbb|be \d{3}|s\d|rabe|rbde|abe|triebwagen|volvo|engine|train|tram|lok\w*|dach|carillon|astronomical|justitia|drawing|painting|gemälde|zeichnung|1[5-9]\d\d)\b/i;
const FREI = /^(cc0|cc by(-sa)? \d|public domain|cc-by)/i;
const klar = s => String(s || '').replace(/<span style="display: ?none;?">.*?<\/span>/gi, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, '’').replace(/&nbsp;/g, ' ').replace(/\((?:talk|Diskussion)\)/g, '').replace(/\s+/g, ' ').trim();
const meter = (a, b, c, d) => Math.hypot((a - c) * 111320, (b - d) * 111320 * Math.cos(a * Math.PI / 180));
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
/** Aufnahmezeit aus den vielen Schreibweisen: {jahr, monat, stunde}. Fehlt etwas, bleibt es leer. Rein, geprüft. */
export function wann(s) { s = klar(s); const m = s.match(/((?:18|19|20)\d\d)-(\d\d)(?:-(\d\d)(?:[ T](\d\d):(\d\d))?)?/); if (m) return { jahr: +m[1], monat: +m[2] || null, stunde: m[4] != null ? +m[4] : null }; const j = s.match(/\b((?:18|19|20)\d\d)\b/); return { jahr: j ? +j[1] : null, monat: null, stunde: null }; }
export const zeitwort = w => (w && w.jahr ? `${w.monat ? MON[w.monat - 1] + ' ' : ''}${w.jahr}` : 'ohne Datum');
/** Aus der Antwort von Commons die besten Bilder: frei verwendbar, gross genug, neu, nah, zum Tageslicht passend. Rein, geprüft. */
export function waehle(seiten, lat, lon, { nacht = false, monat = 0, hoch = true, zahl = 14 } = {}) {
  const L = []; for (const s of seiten || []) { const i = (s.imageinfo || [])[0], x = i && i.extmetadata; if (!x || i.mime !== 'image/jpeg' || !i.thumburl) continue; const name = klar(String(s.title).replace(/^File:/, '').replace(/\.\w+$/, '')).replace(/_/g, ' '), liz = klar(x.LicenseShortName && x.LicenseShortName.value); if (!FREI.test(liz) || Math.min(i.width, i.height) < 1300 || i.width / i.height > 2.4 || i.height / i.width > 2) continue; const t = wann(x.DateTimeOriginal && x.DateTimeOriginal.value); if (WEG.test(name) || t.jahr && t.jahr < 2005) continue;
    const c = (s.coordinates || [])[0], d = c ? meter(lat, lon, c.lat, c.lon) : 400, stufe = /featured/.test((x.Assessments || {}).value) ? 3 : /quality/.test((x.Assessments || {}).value) ? 2 : /valued/.test((x.Assessments || {}).value) ? 1 : 0, dunkel = /night|nacht|abend|dusk|blue hour|dämmer|evening/i.test(name + ' ' + klar((x.ImageDescription || {}).value)) || t.stunde != null && (t.stunde >= 21 || t.stunde < 5);
    let p = stufe * 26 - d / 9 + Math.max(0, (t.jahr || 2008) - 2008) * 1.2 + (dunkel === nacht ? 14 : nacht ? 0 : -10); if (hoch && i.height > i.width) p += 9; if (monat && t.monat) p += 5 - Math.min(Math.abs(monat - t.monat), 12 - Math.abs(monat - t.monat)) * 1.4;
    L.push({ url: i.thumburl.split('?')[0], seite: i.descriptionurl, name: name.replace(/\s*[-–]?\s*panoramio.*$/i, '').replace(/\s*\(\d{4,}\)$/, '').replace(/\s\d{4}-\d\d-\d\d.*$/, ''), wer: klar((x.Artist || {}).value).slice(0, 60) || 'unbekannt', lizenz: liz, lizenzUrl: (x.LicenseUrl || {}).value || '', zeit: t, quer: i.width > i.height, d: Math.round(d), stufe, p }); }
  L.sort((a, b) => b.p - a.p); const je = {}; return L.filter(b => (je[b.wer] = (je[b.wer] || 0) + 1) <= 5).slice(0, zahl);
}
const MERK = new Map();
/** Bilder zu einem Punkt. Zuerst geprüfte Bilder, reicht das nicht, alle mit Ortsangabe. weit: Umkreis in Metern */
export async function fotos(lat, lon, { weit = 450, ...o } = {}) {
  const k = `${lat.toFixed(4)},${lon.toFixed(4)}`; let S = MERK.get(k); if (!S) {
    const hol = async (q, ms = 9000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(API + '?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, origin: '*', prop: 'imageinfo|coordinates', iiprop: 'url|size|mime|extmetadata', iiurlwidth: 1920, iiextmetadatafilter: FELDER, colimit: 50, ...q }), { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw Error('Commons ' + r.status); return ((await r.json()).query || {}).pages || []; } finally { clearTimeout(t); } };
    const gut = w => hol({ generator: 'search', gsrnamespace: 6, gsrlimit: 40, gsrsearch: `haswbstatement:P6731=Q63348069|P6731=Q63348049 nearcoord:${w}m,${k}` });
    S = await gut(weit); if (waehle(S, lat, lon, o).length < 5) { const E = await Promise.all([gut(weit * 4).catch(() => []), hol({ generator: 'geosearch', ggscoord: k.replace(',', '|'), ggsradius: Math.min(10000, weit * 2), ggslimit: 50, ggsnamespace: 6 }).catch(() => [])]), da = new Set(S.map(x => x.pageid)); for (const x of E.flat()) if (!da.has(x.pageid)) { da.add(x.pageid); S.push(x); } }
    MERK.set(k, S); if (MERK.size > 12) MERK.delete(MERK.keys().next().value);
  }
  return waehle(S, lat, lon, o);
}
