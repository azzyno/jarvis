/* Kontext: Tageszeit, Wetterlage, passende Begrüssung und nur die gerade relevanten Hinweise.
   Reine Funktionen, deterministisch testbar. Daten stammen aus dem Wetterdienst (Open-Meteo über das Backend). */

const TZ = 'Europe/Zurich';
const hm = d => { const [h, m] = d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }).split(':').map(Number); return h * 60 + m; };
const toMin = s => { const m = String(s || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };

export function dayPhase(date = new Date(), wx = null) {
  const t = hm(date), day = wx && wx.tage && wx.tage[0];
  const rise = toMin(day && day.sonnenaufgang) ?? 7 * 60 + 45, set = toMin(day && day.sonnenuntergang) ?? 16 * 60 + 45;
  if (t >= rise - 60 && t < rise + 150) return 'morgen';
  if (t >= rise + 150 && t < set - 75) return 'tag';
  if (t >= set - 75 && t < set + 90) return 'abend';
  return 'nacht';
}

export function weatherKind(code) {
  if (code == null) return 'unbekannt';
  if (code <= 1) return 'klar';
  if (code <= 3) return 'wolkig';
  if (code === 45 || code === 48) return 'nebel';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'schnee';
  if (code >= 95) return 'gewitter';
  return 'regen';
}

/* Licht der Umgebung je Tageszeit: CSS-Farben und die Töne für die Spiegelungen im Chrom */
export const PALETTES = {
  morgen: { css: ['#2a2f3f', '#c9b6c9', '#f2d9c4'], sky: { a: [.78, .72, .86], b: [1, .9, .86], c: [.28, .24, .3] } },
  tag: { css: ['#14273d', '#9fd8ff', '#e8f3ff'], sky: { a: [.5, .7, .95], b: [1, .97, 1], c: [.22, .25, .31] } },
  abend: { css: ['#24192b', '#d9a07a', '#a99ad9'], sky: { a: [.62, .5, .78], b: [1, .78, .62], c: [.26, .2, .26] } },
  nacht: { css: ['#070c18', '#3d6fb8', '#9fb7e8'], sky: { a: [.3, .42, .7], b: [.72, .8, 1], c: [.12, .14, .2] } },
};
export function ambience(date, wx) {
  const phase = dayPhase(date, wx), kind = weatherKind(wx && wx.jetzt && wx.jetzt.code);
  const p = PALETTES[phase];
  const dim = kind === 'regen' || kind === 'gewitter' ? .82 : kind === 'nebel' ? .88 : kind === 'wolkig' ? .93 : 1;
  const sky = { a: p.sky.a.map(v => v * dim), b: p.sky.b.map(v => v * (kind === 'nebel' ? .9 : 1)), c: p.sky.c };
  return { phase, kind, css: p.css, sky };
}

const GREET = {
  morgen: ['Guten Morgen, Boss.', 'Morgen, Boss. Alles bereit.', 'Guten Morgen. Der Tag gehört dir.'],
  tag: ['Guten Tag, Boss.', 'Hallo, Boss.', 'Schön, dich zu sehen, Boss.'],
  abend: ['Guten Abend, Boss.', 'Abend, Boss. Ruhiger Ausklang?', 'Guten Abend. Ich bin da.'],
  nacht: ['Noch wach, Boss?', 'Späte Stunde, Boss.', 'Ruhige Nacht, Boss.'],
};
/** Begrüssung: passend zur Tageszeit, nie zweimal hintereinander gleich */
export function greeting(date, wx, lastKey = '') {
  const hr = Math.floor(hm(date) / 60);   /* Begrüssung nach Uhrzeit, Licht nach Sonnenstand */
  const phase = hr >= 5 && hr < 11 ? 'morgen' : hr >= 11 && hr < 17 ? 'tag' : hr >= 17 && hr < 23 ? 'abend' : 'nacht', list = GREET[phase];
  const options = list.map((t, i) => phase + i).filter(k => k !== lastKey);
  const key = options[Math.floor((date.getMinutes() + date.getDate()) % options.length)];
  return { key, text: list[+key.slice(phase.length)], phase };
}

/** Nur was jetzt relevant ist – höchstens zwei Hinweise. Ohne Anlass: keine Hinweise. */
export function hints(date, wx, sys = {}) {
  const out = [];
  if (sys.offline) out.push({ id: 'offline', level: 'warn', text: 'Keine Internetverbindung – ich arbeite mit dem letzten Stand.' });
  else if (sys.chatDown) out.push({ id: 'chat', level: 'warn', text: 'Mein Sprachmodell ist gerade nicht erreichbar.' });
  if (sys.safeMode) out.push({ id: 'safe', level: 'warn', text: 'Sicherer Modus: Grafik läuft sparsam nach einem unerwarteten Ende.' });
  const j = wx && wx.jetzt, st = (wx && wx.stunden) || [];
  if (j && wx._status !== 'OFFLINE') {
    const kind = weatherKind(j.code);
    const next = st.slice(0, 4).find(h => (h.regen_prozent || 0) >= 55);
    if (kind !== 'regen' && kind !== 'gewitter' && kind !== 'schnee' && next) out.push({ id: 'rain', level: 'info', text: `Regen ab ${next.zeit} (${next.regen_prozent} %) – Schirm mitnehmen.` });
    else if (kind === 'schnee') out.push({ id: 'snow', level: 'info', text: 'Es schneit – plane mehr Zeit für den Weg ein.' });
    if (j.temp != null && j.temp <= 0.5 && kind !== 'schnee') out.push({ id: 'ice', level: 'info', text: `${Math.round(j.temp)}° – Glättegefahr auf Strassen und Wegen.` });
    if (j.boeen != null && j.boeen >= 60) out.push({ id: 'wind', level: 'warn', text: `Sturmböen bis ${Math.round(j.boeen)} km/h.` });
  }
  return out.slice(0, 2);
}
