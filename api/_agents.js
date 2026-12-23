// JARVIS BLACK INTELLIGENCE · Agentennetz, Mission Scheduler, Money Engine
// Läuft komplett auf dem Server: Takt kommt von GitHub Actions (alle 15 min) und Vercel Cron (Fallback).
// Grundsatz: nichts erfinden. Jede Möglichkeit braucht echte Quellen, jede Zahl ist als real, Schätzung oder Prognose markiert.

export const AGENTS = {
  PRIME:     { rolle: 'Koordinator aller Agenten', farbe: '#e8d2a0', tools: ['weltlage', 'nachrichten', 'gedaechtnis_suchen', 'finanzen', 'maerkte'], budget: 3 },
  ATHENA:    { rolle: 'Internationale Recherche & Faktenprüfung', farbe: '#9fb4d8', tools: ['nachrichten', 'weltlage'], budget: 2 },
  MIDAS:     { rolle: 'Geschäftsmöglichkeiten & Marktanalysen', farbe: '#d9b45a', tools: ['nachrichten', 'maerkte'], budget: 3 },
  FORTUNA:   { rolle: 'Persönliche Finanzen, Budget, Sparen', farbe: '#8fc7a4', tools: ['finanzen', 'maerkte', 'gedaechtnis_suchen'], budget: 1 },
  ORACLE:    { rolle: 'Trends & Zukunftsszenarien', farbe: '#b49ad8', tools: ['nachrichten', 'maerkte'], budget: 2 },
  PHANTOM:   { rolle: 'Marketing, Branding, Wettbewerb', farbe: '#d88f9a', tools: ['nachrichten'], budget: 2 },
  APOLLO:    { rolle: 'Musik, Künstlerentwicklung (AZZYNO)', farbe: '#e0a26a', tools: ['nachrichten'], budget: 1, hinweis: 'Streaming-Statistiken nicht verbunden – nur öffentliche Recherche' },
  HERMES:    { rolle: 'E-Mail, Termine, Kommunikation', farbe: '#7fb8c9', tools: [], budget: 0, nicht_verbunden: 'Gmail/Kalender noch nicht verbunden' },
  ARCHITECT: { rolle: 'Software & Fehlerbehebung', farbe: '#a9b0bb', tools: [], budget: 1 },
  SENTINEL:  { rolle: 'Überwachung der eigenen Systeme', farbe: '#c9c3b4', tools: [], budget: 0 },
  ATLAS:     { rolle: 'Geografie, Mobilität, Weltlage, Kurdistan', farbe: '#6fa0c8', tools: ['weltlage', 'nachrichten', 'kurdistan', 'wetter'], budget: 2 },
};

// Vorlagen, die der Boss mit einem Tipp aktivieren kann
export const VORLAGEN = [
  { agent: 'SENTINEL', titel: 'System-Check', art: 'system', takt: 'stündlich', auftrag: 'Alle eigenen Schnittstellen prüfen und bei Ausfall melden.' },
  { agent: 'MIDAS', titel: 'Geschäftsmöglichkeiten Schweiz', art: 'scan', takt: 'wöchentlich', zeit: '07:30', auftrag: 'Neue, realistische Einnahmequellen für eine Einzelperson in der Schweiz finden: digitale Dienstleistungen, KI für KMU, lokale Marktlücken.' },
  { agent: 'ORACLE', titel: 'KI- & Tech-Trends der Woche', art: 'llm', takt: 'wöchentlich', zeit: '08:00', auftrag: 'Die wichtigsten KI- und Tech-Entwicklungen dieser Woche zusammenfassen und einschätzen, was davon für Onlyhair, AZZYNO oder neue Einnahmen relevant ist.' },
  { agent: 'ATLAS', titel: 'Kurdistan-Lage', art: 'llm', takt: 'täglich', zeit: '07:00', auftrag: 'Aktuelle Lage in Başûr, Bakur, Rojava und Rojhilat. Bestätigtes klar von Unbestätigtem trennen.' },
  { agent: 'FORTUNA', titel: 'Finanz-Check', art: 'llm', takt: 'täglich', zeit: '06:45', auftrag: 'Fällige Rechnungen und auslaufende Verträge der nächsten 14 Tage prüfen. Nur aus den eigenen Einträgen, nichts erfinden.' },
  { agent: 'PHANTOM', titel: 'Coiffeur-Markt Bern beobachten', art: 'llm', takt: 'wöchentlich', zeit: '09:00', auftrag: 'Öffentliche Nachrichten und Trends zum Coiffeur- und Beauty-Markt in Bern/Schweiz: Konkurrenz, Preise, Marketing-Ideen für Onlyhair.' },
  { agent: 'APOLLO', titel: 'Musik-Chancen AZZYNO', art: 'llm', takt: 'wöchentlich', zeit: '10:00', auftrag: 'Öffentliche Chancen für einen Schweizer Rap-Künstler: seriöse Playlists, Musikblogs, Radiosender, Wettbewerbe, Förderungen. Keine gekauften Streams.' },
];

import { OHNE_TARIF, ohneTarif } from './_leitung.js';
import { ohneGedanken } from './_werk.js';
const PREIS = { 'gemma-4-31b-it': [0, 0], 'gemma-4-26b-a4b-it': [0, 0], 'gemini-flash-lite-latest': [0.10, 0.40], 'gemini-flash-latest': [0.30, 2.50], 'gemini-3.8-flash': [0.30, 2.50] };   // USD pro 1 Mio. Tokens (Listenpreis)
const CHF = 0.80;   // USD → CHF, grob
export const kosten = (model, u) => { const p = PREIS[model] || [0.3, 2.5]; return ((u.prompt_tokens || 0) * p[0] + (u.completion_tokens || 0) * p[1]) / 1e6 * CHF; };

const BASIS = `Du bist ein Agent von JARVIS BLACK INTELLIGENCE, dem privaten Betriebssystem deines Eigentümers ("Boss") in Bern, Schweiz.
Er betreibt die Coiffeur-Kette Onlyhair (Köniz, Shoppyland, Münsingen, Thun) und ist Musiker (AZZYNO). Beträge in CHF.
Regeln: Erfinde nie Fakten, Zahlen, Quellen oder Verbindungen. Nutze die Werkzeuge. Trenne klar: BESTÄTIGT (mehrere seriöse Quellen), BERICHT (eine Quelle), ANALYSE, PROGNOSE.
Versprich nie Gewinne. Keine Spam- oder Bot-Methoden. Du führst keine Käufe, Zahlungen oder Veröffentlichungen aus – du lieferst Analysen und Entwürfe.
Antworte auf Deutsch (Schweizer Schreibweise, kein ß), knapp, max. 220 Wörter, ohne Markdown-Sternchen. Letzte Zeile genau: WICHTIG: ja  oder  WICHTIG: nein (ja nur, wenn der Boss heute davon wissen muss).`;

export function makeAgents({ q, enc, dec, getJ, SELF, E, siriTool, SIRI_TOOLS, pushAll, KI = null }) {
  const key = () => { const k = String(E.GEMINI_KEY || '').match(/AIza[0-9A-Za-z_\-]{20,}|AQ\.[A-Za-z0-9_\-.]{20,}/); if (!k) throw new Error('kein Gehirn (GEMINI_KEY fehlt)'); return k[0]; };
  async function llm(messages, { tools, models = OHNE_TARIF, max = 900, temp = .4 } = {}) {
    models = models.filter(ohneTarif).length ? models.filter(ohneTarif) : OHNE_TARIF; if (KI) await KI.vor(true, models[0]);   /* im Hintergrund nur Modelle ohne Tarif */
    let last = '';
    for (const model of models) {
      try {
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', { method: 'POST', signal: AbortSignal.timeout(30000),
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key() },
          body: JSON.stringify({ model, messages, temperature: temp, max_tokens: max, ...(tools && tools.length ? { tools } : {}) }) });
        if (!r.ok) { last = model + ' ' + r.status; continue; }
        const d = await r.json(); const m = d.choices && d.choices[0] && d.choices[0].message;
        if (m) return { m: { ...m, content: ohneGedanken(m.content) }, model, usage: d.usage || {} };
      } catch (e) { last = model + ' ' + e.message; }
    }
    throw new Error('Gehirn nicht erreichbar (' + last + ')');
  }

  /* ---- Einstellungen ---- */
  const getS = async (k, d) => { const r = await q('select v from jv_settings where k = $1', [k]); return r.length ? JSON.parse(r[0].v) : d; };
  const setS = (k, v) => q('insert into jv_settings (k, v) values ($1, $2) on conflict (k) do update set v = excluded.v', [k, JSON.stringify(v)]);
  const monat = async () => +(await q("select coalesce(sum(kosten),0)::float s from jv_runs where start >= date_trunc('month', now())"))[0].s;
  const monatAgent = async a => +(await q("select coalesce(sum(kosten),0)::float s from jv_runs where agent = $1 and start >= date_trunc('month', now())", [a]))[0].s;

  /* ---- Zeitplan ---- */
  function naechste(m, von = new Date()) {
    const t = new Date(von);
    if (m.takt === 'manuell') return null;
    if (m.takt === 'stündlich') return new Date(t.getTime() + 3600e3);
    const [hh, mm] = String(m.zeit || '07:00').split(':').map(Number);
    // Zielzeit in Zürich → UTC (Winter +1, Sommer +2)
    const zOff = d => { const s = d.toLocaleString('en-US', { timeZone: 'Europe/Zurich', timeZoneName: 'shortOffset' }); const o = s.match(/GMT([+-]\d+)/); return o ? +o[1] : 1; };
    const ziel = new Date(t); ziel.setUTCHours(hh - zOff(t), mm, 0, 0);
    while (ziel <= t) ziel.setUTCDate(ziel.getUTCDate() + 1);
    if (m.takt === 'wöchentlich') { const tag = m.wochentag ?? 1; while (ziel.getUTCDay() !== tag) ziel.setUTCDate(ziel.getUTCDate() + 1); }
    return ziel;
  }

  /* ---- Ausführung ---- */
  async function runLLM(m, ag) {
    const tools = SIRI_TOOLS.filter(t => ag.tools.includes(t.function.name));
    const msgs = [{ role: 'system', content: BASIS + `\nDu bist ${m.agent}: ${ag.rolle}.` + (ag.hinweis ? ' Hinweis: ' + ag.hinweis + '.' : '') },
      { role: 'user', content: `Datum: ${new Date().toLocaleString('de-CH', { timeZone: 'Europe/Zurich', dateStyle: 'full', timeStyle: 'short' })}\nMission: ${m.titel}\nAuftrag: ${m.auftrag}` }];
    let cost = 0, tok = 0; const quellen = [];
    for (let i = 0; i < 4; i++) {
      const { m: a, model, usage } = await llm(msgs, { tools: i < 3 ? tools : undefined });
      cost += kosten(model, usage); tok += (usage.total_tokens || 0);
      if (a.tool_calls && a.tool_calls.length) {
        msgs.push({ role: 'assistant', content: a.content || '', tool_calls: a.tool_calls });
        for (const tc of a.tool_calls) {
          let args = {}; try { args = JSON.parse(tc.function.arguments || '{}'); } catch (e) {}
          quellen.push({ werkzeug: tc.function.name, mit: args });
          let out; try { out = await Promise.race([siriTool(tc.function.name, args), new Promise(r => setTimeout(() => r('Quelle antwortet nicht.'), 12000))]); } catch (e) { out = 'Fehler: ' + e.message; }
          msgs.push({ role: 'tool', tool_call_id: tc.id, content: String(out).slice(0, 6000) });
        }
        continue;
      }
      const text = String(a.content || '').replace(/[*#`]/g, '').trim();
      const wichtig = /WICHTIG:\s*ja/i.test(text);
      return { text: text.replace(/\n?WICHTIG:\s*(ja|nein)\s*$/i, '').trim(), wichtig, kosten: cost, tokens: tok, quellen };
    }
    return { text: 'Abgebrochen: zu viele Werkzeug-Schritte.', wichtig: false, kosten: cost, tokens: tok, quellen };
  }

  // SENTINEL: echte Prüfung der eigenen Schnittstellen, ohne KI-Kosten
  async function runSystem() {
    const checks = [['Wetter', 'weather?lat=46.948&lon=7.4474'], ['Nachrichten', 'news'], ['Suche', 'search?q=Bern'], ['Märkte', 'quotes'], ['Satelliten', 'sats'], ['Flüge', 'flights?lat=46.95&lon=7.45&nm=40']];
    const res = await Promise.all(checks.map(async ([n, p]) => { const t0 = Date.now(); const d = await getJ(SELF + p, 20000); return { n, ok: !!d, ms: Date.now() - t0 }; }));
    const down = res.filter(r => !r.ok);
    const text = down.length ? `Ausfall: ${down.map(d => d.n).join(', ')}. Übrige ${res.length - down.length} Dienste in Ordnung.` : `Alle ${res.length} Dienste erreichbar. Langsamster: ${res.sort((a, b) => b.ms - a.ms)[0].n} (${res[0].ms} ms).`;
    return { text, wichtig: down.length >= 2, kosten: 0, tokens: 0, quellen: res };
  }

  // MIDAS: Opportunity Scanner – nur aus tatsächlich gefundenen Artikeln
  async function runScan(m) {
    const themen = ['KI Dienstleistung KMU Schweiz', 'Marktlücke Schweiz Startup', 'digitale Produkte verkaufen Schweiz', 'Coiffeur Branche Schweiz Trend', 'Automatisierung kleine Unternehmen Schweiz'];
    const res = await Promise.all(themen.map(t => getJ(SELF + 'search?q=' + encodeURIComponent(t), 15000)));
    const art = []; res.forEach((d, i) => (d && d.artikel || []).slice(0, 6).forEach(a => art.push({ i: art.length + 1, thema: themen[i], titel: a.t, quelle: a.s, url: a.u, datum: a.zeit || a.d })));
    if (art.length < 3) return { text: 'Zu wenige Quellen erreichbar – Scan verschoben.', wichtig: false, kosten: 0, tokens: 0, quellen: [], fehler: true };
    const { m: a, model, usage } = await llm([
      { role: 'system', content: BASIS.replace(/Letzte Zeile[^\n]+/, '') + `\nDu bist MIDAS. Antworte NUR mit JSON: {"moeglichkeiten":[{"titel":"","beschreibung":"","art":"Dienstleistung|Produkt|Software|Lokal|Affiliate|Kunden","investition_chf":"z.B. 0–500","zeitaufwand":"z.B. 5 h/Woche","konkurrenz":"tief|mittel|hoch","recht":"was zu beachten ist","risiko":"tief|mittel|hoch","umsatz_prognose_chf_monat":"Spanne, klar als Prognose","passt_zu":"Onlyhair|AZZYNO|neu","erster_schritt":"","belege":[Artikelnummern]}]} – höchstens 4 Einträge, nur Möglichkeiten, die durch mindestens einen der Artikel gestützt werden. Keine Fantasiezahlen: Spannen konservativ.` },
      { role: 'user', content: `Auftrag: ${m.auftrag}\nArtikel:\n` + art.map(x => `[${x.i}] ${x.titel} (${x.quelle}, ${x.datum || ''})`).join('\n') }], { max: 1800, temp: .3 });
    const cost = kosten(model, usage);
    let j = null; try { j = JSON.parse(String(a.content).replace(/^[^{]*/, '').replace(/[^}]*$/, '')); } catch (e) {}
    const L = (j && Array.isArray(j.moeglichkeiten) ? j.moeglichkeiten : []).slice(0, 4);
    let neu = 0;
    for (const o of L) {
      const belege = (o.belege || []).map(n => art.find(x => x.i === +n)).filter(Boolean);
      if (!belege.length || !o.titel) continue;                       // ohne Beleg wird nichts gespeichert
      const score = Math.max(1, Math.min(100, 60 + (o.risiko === 'tief' ? 12 : o.risiko === 'hoch' ? -15 : 0) + (o.konkurrenz === 'tief' ? 12 : o.konkurrenz === 'hoch' ? -12 : 0) + (o.passt_zu && o.passt_zu !== 'neu' ? 10 : 0) + Math.min(10, belege.length * 4)));
      const tagk = String(o.titel).toLowerCase().replace(/\W+/g, ' ').trim().slice(0, 60);
      const ex = await q('select id from jv_opps where tag = $1', [tagk]); if (ex.length) continue;
      await q('insert into jv_opps (tag, agent, art, score, data) values ($1, $2, $3, $4, $5)', [tagk, 'MIDAS', String(o.art || 'Idee').slice(0, 30), score, enc(JSON.stringify({ ...o, belege: belege.map(b => ({ titel: b.titel, quelle: b.quelle, url: b.url, datum: b.datum })), kennzeichnung: 'Analyse & Prognose – keine Garantie' }))]);
      neu++;
    }
    return { text: neu ? `${neu} neue Möglichkeit${neu > 1 ? 'en' : ''} aus ${art.length} Artikeln gefunden. Details im Radar.` : `Keine neue belegbare Möglichkeit in ${art.length} Artikeln.`, wichtig: neu > 0, kosten: cost, tokens: usage.total_tokens || 0, quellen: art.slice(0, 12).map(x => ({ titel: x.titel, quelle: x.quelle, url: x.url })) };
  }

  async function run(m, { manuell } = {}) {
    const ag = AGENTS[m.agent] || AGENTS.PRIME;
    if (ag.nicht_verbunden) return {ok:false,fehler:ag.nicht_verbunden};
    if(await getS('notaus',false))return {ok:false,fehler:'Not-Aus aktiv'};
    if(m.art!=='system' && ((await monat()) >= await getS('budget_chf',5) || (ag.budget && await monatAgent(m.agent)>=ag.budget)))return {ok:false,fehler:'Geschätztes Budget erreicht'};
    const [r0] = await q("insert into jv_runs (mission_id, agent, status, versuch) values ($1, $2, 'läuft', $3) returning id", [m.id, m.agent, (m.fehler || 0) + 1]);
    try {
      const out = m.art === 'system' ? await runSystem() : m.art === 'scan' ? await runScan(m) : await runLLM(m, ag);
      if (out.fehler) throw new Error(out.text);
      if(await getS('notaus',false)){await q("update jv_runs set status='fehler', ende=now(), kosten=$2, tokens=$3 where id=$1",[r0.id,out.kosten||0,out.tokens||0]);return {ok:false,fehler:'Not-Aus; Ergebnis verworfen'};}
      await q("update jv_runs set status = 'ok', ende = now(), ergebnis = $2, quellen = $3, kosten = $4, tokens = $5, wichtig = $6 where id = $1", [r0.id, enc(out.text), JSON.stringify(out.quellen || []).slice(0, 20000), out.kosten || 0, out.tokens || 0, !!out.wichtig]);
      const nx = naechste(m);
      await q("update jv_missions set letzte = now(), naechste = $2, laeufe = laeufe + 1, fehler = 0, kosten = kosten + $3 where id = $1", [m.id, nx, out.kosten || 0]);
      if (out.wichtig && !manuell) { try { await pushAll('JARVIS · Mission', 'Ein wichtiges Missionsergebnis ist verfügbar.', './bi.html?mission'); } catch (e) {} }
      return { ok: true, run: +r0.id, ...out };
    } catch (e) {
      const f = (m.fehler || 0) + 1;
      // automatische Wiederholung: 5, 20, 60 Minuten – danach normaler Takt
      const wait = [5, 20, 60][f - 1];
      const nx = wait ? new Date(Date.now() + wait * 60e3) : naechste(m);
      await q("update jv_runs set status = 'fehler', ende = now(), ergebnis = $2 where id = $1", [r0.id, enc(String(e.message).slice(0, 300))]);
      await q('update jv_missions set fehler = $2, naechste = $3 where id = $1', [m.id, wait ? f : 0, nx]);
      return { ok: false, run: +r0.id, fehler: String(e.message).slice(0, 200), nochmals: nx };
    }
  }

  async function tick() {
    if (await getS('notaus', false)) return { notaus: true, gelaufen: 0 };
    const budget = await getS('budget_chf', 5);
    await q("update jv_runs set status = 'fehler', ende = now() where status = 'läuft' and start < now() - interval '10 minutes'");
    const due = await q("select * from jv_missions where status = 'aktiv' and naechste is not null and naechste <= now() and id = any($1::bigint[]) order by prioritaet desc, naechste limit 3", [await getS('missionen_frei', [])]);   /* frühere Missionen laufen erst nach einzelner Freigabe */
    const out = []; const t0 = Date.now(); let spent = await monat();
    for (const m of due) {
      if (await getS('notaus',false) || Date.now() - t0 > 40000) break;                         // Vercel-Zeitlimit einhalten
      const ag = AGENTS[m.agent] || {};
      const teuer = m.art !== 'system';
      if (teuer && spent >= budget) { await q("insert into jv_runs (mission_id, agent, status, ende, ergebnis) values ($1, $2, 'übersprungen', now(), $3)", [m.id, m.agent, enc('Monatsbudget erreicht – pausiert bis zur Freigabe.')]); await q('update jv_missions set naechste = $2 where id = $1', [m.id, naechste(m)]); out.push({ id: +m.id, uebersprungen: 'Budget' }); continue; }
      if (teuer && ag.budget && await monatAgent(m.agent) >= ag.budget) { await q("insert into jv_runs (mission_id, agent, status, ende, ergebnis) values ($1, $2, 'übersprungen', now(), $3)", [m.id, m.agent, enc(`Agentenbudget ${ag.budget} CHF erreicht.`)]); await q('update jv_missions set naechste = $2 where id = $1', [m.id, naechste(m)]); out.push({ id: +m.id, uebersprungen: 'Agentenbudget' }); continue; }
      const r = await run(m); spent += r.kosten || 0; out.push({ id: +m.id, ok: r.ok });
    }
    await setS('letzter_takt', new Date().toISOString());
    return { gelaufen: out.length, details: out };
  }

  /* ---- Ansicht ---- */
  const runRow = r => ({ id: +r.id, mission: r.mission_id && +r.mission_id, agent: r.agent, status: r.status, start: r.start, ende: r.ende, versuch: r.versuch, ergebnis: dec(r.ergebnis), quellen: r.quellen, kosten: +r.kosten || 0, tokens: r.tokens, wichtig: r.wichtig, titel: r.titel });
  const misRow = m => ({ id: +m.id, agent: m.agent, titel: m.titel, art: m.art, auftrag: dec(m.auftrag), takt: m.takt, zeit: m.zeit, wochentag: m.wochentag, status: m.status, prioritaet: m.prioritaet, naechste: m.naechste, letzte: m.letzte, laeufe: m.laeufe, fehler: m.fehler, kosten: +m.kosten || 0 });

  async function overview() {
    const missions = (await q("select * from jv_missions where status <> 'beendet' order by prioritaet desc, id")).map(misRow);
    const runs = (await q('select r.*, m.titel from jv_runs r left join jv_missions m on m.id = r.mission_id order by r.start desc limit 30')).map(runRow);
    const perAgent = await q("select agent, count(*)::int n, coalesce(sum(kosten),0)::float k, max(start) zuletzt, sum(case when status='läuft' then 1 else 0 end)::int laeuft from jv_runs where start >= date_trunc('month', now()) group by agent");
    const agents = Object.entries(AGENTS).map(([n, a]) => { const s = perAgent.find(x => x.agent === n) || {}; return { name: n, rolle: a.rolle, farbe: a.farbe, budget: a.budget, status: a.nicht_verbunden ? 'nicht verbunden' : s.laeuft ? 'arbeitet' : missions.some(m => m.agent === n && m.status === 'aktiv') ? 'bereit' : 'ruht', hinweis: a.nicht_verbunden || a.hinweis || '', laeufe_monat: s.n || 0, kosten_monat: s.k || 0, zuletzt: s.zuletzt || null, missionen: missions.filter(m => m.agent === n).length }; });
    const opps = (await q("select * from jv_opps where status <> 'verworfen' order by score desc, erstellt desc limit 40")).map(o => ({ id: +o.id, agent: o.agent, art: o.art, score: o.score, status: o.status, erstellt: o.erstellt, ...JSON.parse(dec(o.data)) }));
    return { agents, missions, runs, opps, vorlagen: VORLAGEN, budget_chf: await getS('budget_chf', 5), kosten_monat: await monat(), notaus: await getS('notaus', false), letzter_takt: await getS('letzter_takt', null), takt_eingerichtet: !!(await getS('tick_hash', null)), kosten_hinweis: 'Kosten = Listenpreis der KI-Modelle (geschätzt). Auf der Gemini-Gratis-Stufe zahlst du effektiv 0 CHF.' };
  }

  async function saveMission(b) {
    const agent = AGENTS[b.agent] ? b.agent : 'PRIME';
    const art = ['llm', 'scan', 'system'].includes(b.art) ? b.art : 'llm';
    const takt = ['stündlich', 'täglich', 'wöchentlich', 'manuell'].includes(b.takt) ? b.takt : 'täglich';
    const m = { agent, art, takt, zeit: /^\d{1,2}:\d{2}$/.test(b.zeit || '') ? b.zeit : '07:00', wochentag: Number.isInteger(+b.wochentag) ? +b.wochentag % 7 : 1, titel: String(b.titel || '').trim().slice(0, 80), auftrag: String(b.auftrag || '').trim().slice(0, 1500), prioritaet: Math.max(0, Math.min(9, +b.prioritaet || 5)) };
    if (!m.titel || (!m.auftrag && art === 'llm')) throw new Error('Titel und Auftrag nötig');
    const nx = takt === 'manuell' ? null : (takt === 'stündlich' ? new Date(Date.now() + 60e3) : naechste(m));
    if (b.id) { await q('update jv_missions set agent=$2, art=$3, takt=$4, zeit=$5, wochentag=$6, titel=$7, auftrag=$8, prioritaet=$9, naechste=$10 where id=$1', [+b.id, agent, art, takt, m.zeit, m.wochentag, m.titel, enc(m.auftrag), m.prioritaet, nx]); return +b.id; }
    const [r] = await q("insert into jv_missions (agent, art, takt, zeit, wochentag, titel, auftrag, prioritaet, naechste) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id", [agent, art, takt, m.zeit, m.wochentag, m.titel, enc(m.auftrag), m.prioritaet, nx]);
    return +r.id;
  }

  return { AGENTS, VORLAGEN, tick, run, overview, saveMission, getS, setS, misRow, runRow, naechste };
}

export const SCHEMA = `
  create table if not exists jv_missions (id bigserial primary key, agent text not null, art text not null default 'llm', titel text not null, auftrag text not null default '', takt text not null default 'täglich', zeit text default '07:00', wochentag int default 1, status text not null default 'aktiv', prioritaet int not null default 5, naechste timestamptz, letzte timestamptz, laeufe int not null default 0, fehler int not null default 0, kosten numeric not null default 0, erstellt timestamptz not null default now());
  create table if not exists jv_runs (id bigserial primary key, mission_id bigint, agent text not null, status text not null, versuch int default 1, start timestamptz not null default now(), ende timestamptz, ergebnis text, quellen jsonb, kosten numeric not null default 0, tokens int default 0, wichtig boolean default false);
  create index if not exists jv_runs_start on jv_runs (start desc);
  create table if not exists jv_opps (id bigserial primary key, tag text unique, agent text, art text, score int, status text not null default 'neu', data text not null, erstellt timestamptz not null default now());
  do $$ begin
    if exists (select 1 from pg_roles where rolname='anon') then execute 'alter table jv_missions enable row level security; alter table jv_runs enable row level security; alter table jv_opps enable row level security; revoke all on jv_missions, jv_runs, jv_opps from anon'; end if;
    if exists (select 1 from pg_roles where rolname='authenticated') then execute 'revoke all on jv_missions, jv_runs, jv_opps from authenticated'; end if;
  end $$;`;
