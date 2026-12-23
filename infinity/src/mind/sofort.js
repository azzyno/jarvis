/* SOFORT: einfache Fragen beantwortet das Gerät selbst, ohne Netz und ohne Sprachmodell. Deutsch, Schweizerdeutsch, Kurmancî. Rein, unit-getestet.
   Im Zweifel null: dann denkt der Server. */
import { parseExpr } from './expr.js';
const E = { null: 0, ein: 1, eins: 1, eine: 1, einen: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, sechzehn: 16, siebzehn: 17, dreizehn: 13, vierzehn: 14, fünfzehn: 15, achtzehn: 18, neunzehn: 19 }, Z = { zwanzig: 20, dreissig: 30, dreißig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
const K = { sifir: 0, yek: 1, du: 2, dudu: 2, sê: 3, çar: 4, pênc: 5, şeş: 6, heft: 7, heşt: 8, neh: 9, deh: 10, yanzdeh: 11, yazdeh: 11, dozdeh: 12, sêzdeh: 13, sêzde: 13, çardeh: 14, pazdeh: 15, panzdeh: 15, şazdeh: 16, şanzdeh: 16, hivdeh: 17, hijdeh: 18, nozdeh: 19, bîst: 20, sî: 30, sih: 30, çil: 40, pêncî: 50, pêncih: 50, şêst: 60, heftê: 70, heftêyî: 70, heştê: 80, nod: 90, sed: 100, hezar: 1000 };
/** «viertausendfünfhundertzwölf» → 4512; kein Zahlwort → null */
export function zahlwort(w) { w = w.toLowerCase(); if (w in E) return E[w]; if (w in Z) return Z[w]; let m;
  if ((m = w.match(/^(.*?)(?:millionen|million)(.*)$/)) && m[0]) { const a = m[1] ? zahlwort(m[1]) : 1, b = m[2] ? zahlwort(m[2]) : 0; return a == null || b == null ? null : a * 1e6 + b; }
  if ((m = w.match(/^(.*?)tausend(?:und)?(.*)$/))) { const a = m[1] ? zahlwort(m[1]) : 1, b = m[2] ? zahlwort(m[2]) : 0; return a == null || b == null || a > 999 ? null : a * 1e3 + b; }
  if ((m = w.match(/^(.*?)hundert(?:und)?(.*)$/))) { const a = m[1] ? zahlwort(m[1]) : 1, b = m[2] ? zahlwort(m[2]) : 0; return a == null || b == null || a > 19 ? null : a * 100 + b; }
  if ((m = w.match(/^(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und(.+)$/)) && m[2] in Z) return E[m[1]] + Z[m[2]]; return null; }
/** Zahlwörter im gesprochenen Satz als Ziffern. Einzelnes «ein», «du» und «sê» bleiben Wörter. */
export function ziffern(t, s = 'de') { const T = String(t).split(/(\s+)/); if (s === 'ku') { const aus = []; for (let i = 0; i < T.length; i++) { let w = T[i].toLowerCase(), v = K[w]; if (v == null || v < 4 && !/^(sed|hezar|û)$/i.test(T[i + 2] || '')) { aus.push(T[i]); continue; } let sum = 0, teil = v, j = i; for (;;) { const n = (T[j + 2] || '').toLowerCase(), nn = (T[j + 4] || '').toLowerCase(); if (n === 'sed' || n === 'hezar') { teil *= K[n]; j += 2; if (n === 'hezar') { sum += teil; teil = 0; } } else if (n === 'û' && K[nn] != null && K[nn] < (teil || sum)) { if (K[(T[j + 6] || '').toLowerCase()] >= 100) { sum += teil; teil = K[nn]; } else teil += K[nn]; j += 4; } else break; } aus.push(String(sum + teil)); i = j; } return aus.join(''); }
  return T.map((w, i) => { const m = w.match(/^([A-Za-zäöüßÄÖÜ]+)([.,!?]*)$/); if (!m || /^(ein|eine|einen)$/i.test(m[1]) || /^acht$/i.test(m[1]) && /^(gib|gebe|auf)$/i.test(T[i - 2] || '')) return w; const v = zahlwort(m[1]); return v == null ? w : v + m[2]; }).join('').replace(/(\d+) (?:komma) (\d+)/gi, '$1.$2'); }
const zahl = n => { const r = Math.round(n * 100) / 100; return r.toLocaleString('de-CH', { maximumFractionDigits: 2 }); };
const KT = ['yekşem', 'duşem', 'sêşem', 'çarşem', 'pêncşem', 'în', 'şemî'], KM = ['Çileyê', 'Sibatê', 'Adarê', 'Nîsanê', 'Gulanê', 'Hezîranê', 'Tîrmehê', 'Tebaxê', 'Îlonê', 'Cotmehê', 'Mijdarê', 'Kanûnê'];
/** Antwort oder null */
export function sofort(text, { jetzt = new Date() } = {}) {
  const roh = String(text || '').trim().toLowerCase().replace(/[?!.,]+$/g, '').replace(/^(?:hey |he |du |sag mal |säg mal |ok |okay )?(?:jarvis,? )?/, '').replace(/,? (?:jarvis|boss|bitte|kurz)$/, '').trim(); if (!roh || roh.length > 90) return null;
  const uhr = jetzt.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }), T = o => jetzt.toLocaleDateString('de-CH', { timeZone: 'Europe/Zurich', ...o }), zh = new Date(jetzt.toLocaleString('en-US', { timeZone: 'Europe/Zurich' }));
  if (/^(?:wie ?viel uhr (?:ist es|haben wir)|wie spät (?:ist es|haben wir es|isch es)|wieviel uhr isch es|was isch (?:für zyt|d zyt)|wele zyt hei mer|wie spaat isch es)(?: (?:jetzt|gerade|itz|jetz))?$/.test(roh)) return `Es ist ${uhr} Uhr.`;
  if (/^(?:saet|sat|seet) (?:çend|çi)(?: ?e)?(?: niha)?$/.test(roh)) return `Saet ${uhr} e.`;
  if (/^(?:welcher tag|welches datum|was für ein tag|der wievielte|den wievielten|was für en tag|weles datum)(?: (?:ist|haben wir|isch|hei mer))?(?: (?:es|heute|hüt))*$/.test(roh)) return `Heute ist ${T({ weekday: 'long', day: 'numeric', month: 'long' })}.`;
  if (/^îro (?:çi roj e|kîjan roj e|çendê mehê ye|çi ye)$/.test(roh)) return `Îro ${KT[zh.getDay()]} e, ${zh.getDate()}ê ${KM[zh.getMonth()]}.`;
  let m = roh.match(/^wie ?viele? tage? (?:sind es )?(?:noch )?bis (weihnachten|neujahr|silvester|newroz)$/); if (m) { const y = zh.getFullYear(), D = { weihnachten: [11, 25], silvester: [11, 31], neujahr: [0, 1], newroz: [2, 21] }[m[1]]; let z = new Date(y, ...D); if (z < new Date(y, zh.getMonth(), zh.getDate())) z = new Date(y + 1, ...D); const n = Math.round((z - new Date(y, zh.getMonth(), zh.getDate())) / 864e5), N = m[1][0].toUpperCase() + m[1].slice(1); return n === 0 ? `Heute ist ${N}.` : n === 1 ? `Morgen ist ${N}.` : `Noch ${n} Tage bis ${N}.`; }
  if (/^(?:danke|merci|vielen dank|danke dir|merci vilmal)$/.test(roh)) return 'Gern, Boss.'; if (/^(?:spas|gelek spas|sipas|zor spas|spas dikim)$/.test(roh)) return 'Ser çavan.';
  /* Rechnen */
  const s = /(ji sedî|çiqas dike| carî )/.test(roh) ? 'ku' : 'de', t = ziffern(roh, s).replace(/(\d)['’ ](?=\d{3}\b)/g, '$1').replace(/^(?:was (?:ist|gibt|git|sind|macht)|wie ?viel (?:ist|sind|gibt|macht)|rechne?(?: mir)?(?: aus)?|berechne?)\s+/, '').replace(/\s+(?:aus|çiqas dike|franken|chf)$/, '').replace(/ (?:franken|chf)\b/g, '');
  if ((m = t.match(/^(\d+(?:\.\d+)?) ?(?:prozent|%) (?:von|vo) (\d+(?:\.\d+)?)$/))) return `Das sind ${zahl(+m[1] * +m[2] / 100)}.`;
  if ((m = t.match(/^ji sedî (\d+(?:\.\d+)?) (?:ji|yê) (\d+(?:\.\d+)?)$/))) return `Ev ${zahl(+m[1] * +m[2] / 100)} e.`;
  const a = t.replace(/ (?:mal|×|x|carî) /g, ' * ').replace(/ (?:geteilt durch|durch|dur|dividiert durch) /g, ' / ').replace(/ (?:plus|und) /g, ' + ').replace(/ minus /g, ' - ');
  if (/^\d+(?:\.\d+)?(?: [-+*/] \d+(?:\.\d+)?)+$/.test(a)) try { const f = parseExpr(a), v = (f.fn || f.run || f)({}); if (Number.isFinite(v)) return s === 'ku' ? `Ev ${zahl(v)} dike.` : `Das gibt ${zahl(v)}.`; } catch (e) {}
  return null;
}
