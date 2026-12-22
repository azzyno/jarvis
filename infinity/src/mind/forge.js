/* DIE SCHMIEDE · JARVIS baut sich selbst neue Werkzeuge.
   Aus einem Satz entsteht ein Bauplan (reine Daten, kein Programmcode). Jeder Bauplan läuft durch clean():
   nur bekannte Bausteine, begrenzte Längen, geprüfte Formeln. So kann ein Sprachmodell Module erschaffen, ohne je Code auszuführen. */
import { parseExpr } from './expr.js';

export const TYPES = ['zaehler', 'regler', 'liste', 'formel', 'timer', 'countdown', 'notiz', 'verlauf', 'wetter', 'kurs'];
export const COLORS = ['#9fd8ff', '#8fe6c4', '#f0e2bf', '#a99ad9', '#ffb59a', '#ffb3cf'];
const str = (v, n, fb = '') => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, n) : '') || fb;
const num = (v, fb, lo = -1e9, hi = 1e9) => { const x = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v; return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : fb; };
const slug = (v, i) => str(v, 24).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9_]+/g, '_').replace(/^[_0-9]+|_+$/g, '') || 'feld' + i;

/** Prüft und bereinigt einen Bauplan. Wirft mit verständlicher Begründung. */
export function clean(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('kein Bauplan');
  const src = Array.isArray(raw.bloecke) ? raw.bloecke.slice(0, 10) : [], used = new Set(), map = {}, out = [];
  src.forEach((b, i) => {
    if (!b || !TYPES.includes(b.typ)) return;
    const base = slug(b.id || b.label || b.typ, i); let id = base; for (let n = 2; used.has(id); n++) id = base + n; used.add(id); if (b.id) map[String(b.id).toLowerCase()] ??= id;
    const o = { typ: b.typ, id, label: str(b.label, 40) };
    if (b.typ === 'zaehler') { o.schritt = num(b.schritt, 1, .01, 1e6); o.start = num(b.start ?? b.wert, 0); o.ziel = num(b.ziel, 0, 0); o.einheit = str(b.einheit, 12); o.taeglich = b.taeglich === true; }
    if (b.typ === 'regler') { o.min = num(b.min, 0); o.max = num(b.max, 100); if (o.max <= o.min) o.max = o.min + 100; o.schritt = num(b.schritt, 1, .001); o.start = num(b.start ?? b.wert, o.min, o.min, o.max); o.einheit = str(b.einheit, 12); }
    if (b.typ === 'liste') o.eintraege = (Array.isArray(b.eintraege) ? b.eintraege : []).slice(0, 30).map(e => str(e && typeof e === 'object' ? e.t ?? e.text : e, 80)).filter(Boolean);
    if (b.typ === 'formel') { o.ausdruck = str(b.ausdruck, 200); o.einheit = str(b.einheit, 12); o.stellen = num(b.stellen, 2, 0, 4); }
    if (b.typ === 'timer') o.minuten = num(b.minuten, 5, .1, 600);
    if (b.typ === 'countdown') { const d = str(b.datum, 25); if (!/^\d{4}-\d\d-\d\d/.test(d) || Number.isNaN(Date.parse(d))) return; o.datum = d; }
    if (b.typ === 'notiz') o.text = str(b.text, 400);
    if (b.typ === 'verlauf') o.quelle = str(b.quelle, 24).toLowerCase();
    if (b.typ === 'wetter') o.ort = str(b.ort, 60);
    if (b.typ === 'kurs') { o.symbol = str(b.symbol, 15).toUpperCase(); if (!/^[\^A-Z0-9.=-]{1,15}$/.test(o.symbol)) return; }
    out.push(o);
  });
  const nums = new Set(out.filter(b => b.typ === 'zaehler' || b.typ === 'regler').map(b => b.id));
  for (const b of out) if (b.typ === 'formel') {
    b.ausdruck = b.ausdruck.replace(/[a-zäöüß_][a-z0-9äöüß_]*/gi, w => map[w.toLowerCase()] || w);
    const e = parseExpr(b.ausdruck), miss = e.names.find(n => !nums.has(n)); if (miss) throw new Error(`Formel «${b.label || b.ausdruck}» kennt «${miss}» nicht`);
  }
  const ok = out.filter(b => { if (b.typ !== 'verlauf') return true; b.quelle = map[b.quelle] || b.quelle; return out.some(x => x.id === b.quelle && x.typ === 'zaehler'); });
  if (!ok.length) throw new Error('der Bauplan hat keinen gültigen Baustein');
  return { titel: str(raw.titel, 40, 'Neues Modul'), farbe: COLORS.includes(raw.farbe) ? raw.farbe : COLORS[(str(raw.titel, 40).length + ok.length) % COLORS.length], bloecke: ok };
}

/** Will der Boss ein Modul? Gibt den Wunsch zurück, sonst null. */
export function wantsForge(text) {
  const t = String(text || '').trim();
  const m = t.match(/^(?:jarvis[, ]+)?(?:bau|baue|schmiede|erschaffe|erstell|erstelle|mach|mache|kreiere)\s+(?:mir\s+)?(?:bitte\s+)?(.+)$/i); if (!m) return null;
  return /(widget|modul|zähler|zaehler|tracker|timer|stoppuhr|liste|rechner|countdown|werkzeug|planer|übersicht|dashboard)/i.test(m[1]) || /^(bau|baue|schmiede)/i.test(t.replace(/^jarvis[, ]+/i, '')) ? m[1].replace(/[.!]+$/, '').trim() : null;
}
const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
export function readDate(t, now = new Date()) {
  const fest = [[/heiligabend/, 12, 24], [/weihnacht/, 12, 25], [/silvester/, 12, 31], [/neujahr/, 1, 1], [/newroz/, 3, 21]].find(f => f[0].test(t));
  let d, m, y; const a = t.match(/(\d{1,2})\.\s*(\d{1,2})\.?(?:\s*(\d{4}))?/), b = t.match(new RegExp(`(\\d{1,2})\\.?\\s*(${MONTHS.join('|')})(?:\\s*(\\d{4}))?`));
  if (fest) [, m, d] = fest; else if (b) { d = +b[1]; m = MONTHS.indexOf(b[2]) + 1; y = +b[3] || 0; } else if (a) { d = +a[1]; m = +a[2]; y = +a[3] || 0; } else return null;
  if (m < 1 || m > 12 || d < 1 || d > new Date(y || 2028, m, 0).getDate()) return null;
  if (!y) { y = now.getFullYear(); if (iso(y, m, d) < iso(now.getFullYear(), now.getMonth() + 1, now.getDate())) y++; }
  return iso(y, m, d);
}
const cap = s => s.replace(/^./, c => c.toUpperCase());

/** Häufige Wünsche sofort und ohne Internet bauen. Alles andere übernimmt das Sprachmodell. */
export function localPlan(wish, now = new Date()) {
  const t = wish.toLowerCase().replace(/\s+/g, ' ');
  let m = t.match(/(?:timer|stoppuhr|countdown)\b.*?(\d+(?:[.,]\d+)?)\s*(sekunde|minute|min\b|stunde)/) || t.match(/(\d+(?:[.,]\d+)?)[\s-]*(sekunde|minute|min\b|stunde)\w*[\s-]*timer/);
  if (m) { const v = +m[1].replace(',', '.'), min = m[2][0] === 's' && m[2][1] === 'e' ? v / 60 : m[2].startsWith('st') ? v * 60 : v; const f = wish.match(/für\s+(?:den |die |das |meinen |meine |mein )?(?!\d)(.+?)(?:\s+(?:mit|von)\s+\d.*)?$/i); return clean({ titel: f ? cap(f[1]) : 'Timer', bloecke: [{ typ: 'timer', label: f ? cap(f[1]) : 'Timer', minuten: min }] }); }
  if (/countdown|wie (lange|viele tage) (noch )?bis/.test(t)) { const d = readDate(t, now); if (d) { const n = wish.match(/(?:zu|zum|zur|bis|für)\s+(?:zum |zur |den |die |das |dem |der |meinem |meiner |meinen |meine )?(.+)$/i); return clean({ titel: n ? cap(n[1]) : 'Countdown', bloecke: [{ typ: 'countdown', label: n ? cap(n[1]) : 'Countdown', datum: d }] }); } }
  m = wish.match(/^(?:eine[nr]?\s+)?(\S*liste)\s*(?:mit|für|:)\s*(.+)$/i);
  if (m && /,|\sund\s/.test(m[2])) return clean({ titel: cap(m[1]), bloecke: [{ typ: 'liste', label: '', eintraege: m[2].split(/,|\s+und\s+/).map(x => cap(x.trim())) }] });
  m = wish.match(/^(?:eine[nr]?\s+)?(?:zähler|tracker)\s+(?:für|von)\s+(?:den |die |das |meine |meinen |mein )?(.+?)(?:[, ]+(?:mit\s+)?ziel\s+(\d+(?:[.,]\d+)?)\s*(\S*))?$/i) || wish.match(/^(?:eine[nr]?\s+)?(\S+?)[-\s]?(?:zähler|tracker)(?:[, ]+(?:mit\s+)?ziel\s+(\d+(?:[.,]\d+)?)\s*(\S*))?$/i);
  if (m) return clean({ titel: cap(m[1]), bloecke: [{ typ: 'zaehler', id: 'wert', label: 'Heute', schritt: 1, ziel: m[2] || 0, einheit: m[3] || '', taeglich: true }, { typ: 'verlauf', label: 'Letzte 7 Tage', quelle: 'wert' }] });
  return null;
}

/** Auftrag an das Sprachmodell: nur Daten, streng begrenzt */
export function prompt(wish, now = new Date(), current = null) {
  return `[JARVIS-SCHMIEDE, Maschinenauftrag] Antworte NUR mit einem JSON-Objekt, ohne Text davor oder danach, ohne Werkzeuge. Heute ist ${iso(now.getFullYear(), now.getMonth() + 1, now.getDate())}.
Form: {"titel":"kurz","bloecke":[...]} mit 1 bis 6 Bausteinen. Erlaubte Bausteine:
{"typ":"zaehler","id":"a","label":"","schritt":1,"start":0,"ziel":8,"einheit":"","taeglich":true}
{"typ":"regler","id":"b","label":"","min":0,"max":100,"schritt":1,"start":10,"einheit":"CHF"}
{"typ":"formel","label":"","ausdruck":"a*b/100","einheit":"CHF","stellen":2} (nur ids von zaehler und regler, + - * / ^ ( ) und min, max, runde, wurzel, wenn(a;b;c))
{"typ":"liste","label":"","eintraege":["..."]} {"typ":"timer","label":"","minuten":5} {"typ":"countdown","label":"","datum":"JJJJ-MM-TT"} {"typ":"notiz","label":"","text":""} {"typ":"verlauf","label":"","quelle":"a"} (quelle: id eines zaehlers) {"typ":"wetter","ort":"Bern"} {"typ":"kurs","symbol":"^SSMI"}
Erfinde keine Messwerte und keine persönlichen Daten. Deutsch, Schweizer Schreibweise.
${current ? 'Bisheriger Bauplan: ' + JSON.stringify(current) + '\nÄnderung: ' : 'Wunsch: '}${String(wish).slice(0, 400)}`;
}
export function readPlan(text) {
  const s = String(text || ''), a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b <= a) throw new Error('keine Daten in der Antwort');
  let j; try { j = JSON.parse(s.slice(a, b + 1)); } catch (e) { throw new Error('Bauplan unlesbar'); }
  return clean(j);
}

/* ---------- Module: Baupläne plus Werte, gespeichert auf diesem Gerät ---------- */
export const dayKey = (d = new Date()) => iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
export function createForge({ store, bus, log, api, now = () => new Date() }) {
  let mods = (store.read('module') || []).filter(m => { try { m.plan = clean(m.plan); return !!m.id; } catch (e) { return false; } });
  mods.forEach(m => { m.werte ||= {}; m.tage ||= {}; m.tag ||= {}; });
  const save = () => { if (!store.write('module', mods)) log.warn('schmiede', 'Speicher voll'); bus.emit('module', mods); };
  const get = id => mods.find(m => m.id === id);
  function value(m, b) {
    if (b.typ === 'zaehler' && b.taeglich && m.tag[b.id] !== dayKey(now())) return b.start;
    const v = m.werte[b.id]; return typeof v === 'number' ? v : b.start || 0;
  }
  const values = m => Object.fromEntries(m.plan.bloecke.filter(b => b.typ === 'zaehler' || b.typ === 'regler').map(b => [b.id, value(m, b)]));
  async function ask(text) { const d = await api.call('chat', 'chat', { method: 'POST', body: { messages: [{ role: 'user', content: text }] }, timeout: 30000, retry: false }); return d.message && d.message.content; }
  async function design(wish, current) {
    if (!current) { const l = localPlan(wish, now()); if (l) return { plan: l, quelle: 'auf dem Gerät' }; }
    const q = prompt(wish, now(), current); const a = await ask(q);
    try { return { plan: readPlan(a), quelle: 'Sprachmodell' }; }
    catch (e) { const b = await ask(`${q}\nDein letzter Versuch war ungültig (${e.message}). Gib nur das korrigierte JSON.`); return { plan: readPlan(b), quelle: 'Sprachmodell' }; }
  }
  return {
    list: () => mods, get, value, values,
    async build(wish) { const { plan, quelle } = await design(wish); const m = { id: 'm' + now().getTime().toString(36) + mods.length, wunsch: String(wish).slice(0, 400), quelle, am: now().getTime(), plan, werte: {}, tage: {}, tag: {} }; mods = [m, ...mods].slice(0, 40); save(); return m; },
    async change(id, wish) { const m = get(id); const { plan } = await design(wish, m.plan); m.plan = plan; save(); return m; },
    set(id, b, v) { const m = get(id); if (!m) return; const k = dayKey(now()); m.werte[b.id] = v; if (b.typ === 'zaehler') { m.tag[b.id] = k; const h = (m.tage[b.id] ||= {}); h[k] = v; const ks = Object.keys(h).sort(); while (ks.length > 60) delete h[ks.shift()]; } save(); },
    pin(id) { const m = get(id); if (m) { m.pin = !m.pin; save(); } return m && m.pin; },
    remove(id) { const i = mods.findIndex(m => m.id === id); if (i < 0) return () => {}; const [m] = mods.splice(i, 1); save(); return () => { mods.splice(i, 0, m); save(); }; },
    series(m, id, n = 7) { const out = []; for (let i = n - 1; i >= 0; i--) { const d = now(); d.setDate(d.getDate() - i); out.push({ tag: d.toLocaleDateString('de-CH', { weekday: 'short' }), v: (m.tage[id] || {})[dayKey(d)] || 0 }); } return out; },
  };
}
