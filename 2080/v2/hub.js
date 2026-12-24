/* JARVIS OMEGA · Zentralen: Kurdistan · Finanzen · Fahrzeuge · Onlyhair
   Keine erfundenen Daten: Live-Quellen sind gekennzeichnet, alles Private kommt aus deinen eigenen Einträgen oder Importen. */
(() => {
  const API = (location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const chf = n => n == null || isNaN(n) ? '–' : 'CHF ' + Number(n).toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const num = v => { const n = parseFloat(String(v ?? '').replace(/['’\s]/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
  const dstr = d => d ? new Date(d).toLocaleDateString('de-CH', { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
  const days = d => Math.round((new Date(d) - new Date(new Date().toDateString())) / 864e5);
  const badge = (t, c) => `<span class="vbadge" style="--c:${c}">${t}</span>`;
  const LIVE = badge('LIVE', '#5fcf8f'), VERB = badge('VERBINDUNG ERFORDERLICH', '#e7cb92'), DEV = badge('IN ENTWICKLUNG', '#8fa7ff'), EIGEN = badge('IHRE DATEN · VERSCHLÜSSELT', '#5fcf8f');

  const el = document.createElement('div'); el.id = 'hub';
  el.innerHTML = `<div class="vx"><button class="vclose" aria-label="Schliessen">✕</button><div class="vk" id="hk">Zentrale</div><h2 id="ht"></h2>
    <div class="vtabs"><button data-m="kurdistan">Kurdistan</button><button data-m="finanzen">Finanzen</button><button data-m="fahrzeuge">Fahrzeuge</button><button data-m="onlyhair">Onlyhair</button></div><div id="hb"></div><div id="vmsg" class="hmsg"></div></div>`;
  document.body.appendChild(el);
  const B = () => el.querySelector('#hb');
  const msg = t => { const m = el.querySelector('.hmsg'); m.textContent = t || ''; if (t) setTimeout(() => { if (m.textContent === t) m.textContent = ''; }, 6000); };
  el.querySelector('.vclose').onclick = () => el.classList.remove('on');
  el.querySelectorAll('.vtabs button').forEach(b => b.onclick = () => open(b.dataset.m));
  let mod = 'kurdistan';
  function open(m) {
    mod = m || mod; el.classList.add('on');
    el.querySelectorAll('.vtabs button').forEach(b => b.classList.toggle('on', b.dataset.m === mod));
    el.querySelector('#ht').textContent = { kurdistan: 'Kurdistan', finanzen: 'Finanzen', fahrzeuge: 'Fahrzeuge', onlyhair: 'Onlyhair' }[mod];
    el.querySelector('#hk').textContent = { kurdistan: 'Intelligence Center · live', finanzen: 'Finance Omega · CHF', fahrzeuge: 'Fahrzeugzentrale', onlyhair: 'Business Intelligence' }[mod];
    ({ kurdistan, finanzen, fahrzeuge, onlyhair })[mod]().catch(e => { B().innerHTML = `<p class="vs">${esc(e.message)}</p>`; });
  }

  /* ---------- gemeinsame Helfer ---------- */
  async function needLogin() {
    if (window.VAULT && VAULT.tok) return false;
    B().innerHTML = `<p>Dieser Bereich enthält private Daten und ist mit Face ID geschützt.</p><button class="vbtn" id="hlog">Mit Face ID öffnen</button>`;
    B().querySelector('#hlog').onclick = async () => { try { await VAULT.login(); open(); } catch (e) { msg(e.name === 'NotAllowedError' ? 'Abgebrochen.' : e.message); } };
    return true;
  }
  const rec = { list: m => VAULT.call('rec-list', { modul: m }), save: (m, typ, data, id) => VAULT.call('rec-save', { modul: m, typ, data, id }), del: (m, id) => VAULT.call('rec-del', { modul: m, id, bestaetigt: true }) };
  async function brain(prompt) {
    const r = await fetch(API + 'chat', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ messages: [{ role: 'user', content: prompt + '\n\nAntworte direkt als Text, ohne Werkzeuge, ohne Markdown.' }] }) });
    const d = await r.json(); return (d.message && d.message.content) || 'Keine Antwort.';
  }
  function form(fields, vals = {}) {
    return fields.map(([k, label, type = 'text', opts]) => type === 'select'
      ? `<label class="vs">${label}</label><select data-k="${k}">${opts.map(o => `<option ${vals[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`
      : `<label class="vs">${label}</label><input data-k="${k}" type="${type}" value="${esc(vals[k] ?? '')}" ${type === 'number' ? 'inputmode="decimal" step="any"' : ''}>`).join('');
  }
  const readForm = root => { const o = {}; root.querySelectorAll('[data-k]').forEach(i => { o[i.dataset.k] = i.type === 'number' ? num(i.value) : i.value.trim(); }); return o; };
  function parseCSV(t) {
    const lines = t.replace(/\r/g, '').split('\n').filter(l => l.trim()); if (!lines.length) return [];
    const sep = [';', ',', '\t'].map(s => [s, lines[0].split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
    const split = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); };
    const head = split(lines[0]).map(h => h.toLowerCase());
    return lines.slice(1).map(l => { const c = split(l), o = {}; head.forEach((h, i) => o[h] = c[i]); return o; });
  }
  /* Screenshot → Daten (Gemini liest, du bestätigst) */
  const SHOT = (t, sub) => `<div class="hshot"><label class="vbtn shotbtn"><span>📷</span> ${t}<input type="file" accept="image/*" class="hshotf" hidden></label><p class="vs" style="margin:6px 0 0">${sub}</p><div class="hshoto"></div></div>`;
  async function squeeze(file) {
    const src = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); });
    const k = Math.min(1, 1500 / Math.max(src.naturalWidth, src.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(src.naturalWidth * k); c.height = Math.round(src.naturalHeight * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .84);
  }
  function wireShot(modul, show) {
    const inp = B().querySelector('.hshotf'); if (!inp) return;
    inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const o = B().querySelector('.hshoto'); o.innerHTML = '<p class="vs">JARVIS liest den Screenshot …</p>';
      try { const d = await VAULT.call('vision', { modul, bild: await squeeze(f) }); show(d.daten || {}, o); } catch (e) { o.innerHTML = `<p class="bad">${esc(e.message)}</p>`; } inp.value = ''; };
  }
  const val = v => v == null || v === '' ? '–' : esc(v);
  const pick = (o, keys) => { for (const k of Object.keys(o)) if (keys.some(x => k.includes(x))) return o[k]; return null; };
  const pDate = v => { if (!v) return null; const m = String(v).match(/(\d{1,2})\.(\d{1,2})\.(\d{2,4})/); if (m) return new Date(+(m[3].length === 2 ? '20' + m[3] : m[3]), m[2] - 1, +m[1]); const d = new Date(v); return isNaN(d) ? null : d; };

  /* =================== KURDISTAN =================== */
  const REG = {
    basur: { n: 'Başûr', d: 'Region Kurdistan (Irak)', q: 'Kurdistan Region Erbil Sulaymaniyah', lon: 44.0, lat: 36.2 },
    bakur: { n: 'Bakur', d: 'Nordkurdistan (Türkei)', q: 'Kurden Türkei Diyarbakır Amed', lon: 40.2, lat: 37.9 },
    rojava: { n: 'Rojava', d: 'Nordostsyrien', q: 'Rojava SDF Nordostsyrien Kurden', lon: 41.0, lat: 36.8 },
    rojhilat: { n: 'Rojhilat', d: 'Ostkurdistan (Iran)', q: 'Kurden Iran Rojhilat Sanandaj', lon: 46.9, lat: 35.3 },
    diaspora: { n: 'Diaspora', d: 'Kurdische Diaspora weltweit', q: 'kurdische Diaspora Kurden Europa', lon: 9, lat: 50 },
  };
  const KURD_SRC = /rudaw|kurdistan24|anf ?news|anfenglish|anha|hawarnews|kurdistan ?chronicle|basnews|k24|medya ?news|bianet|kurdpa|hengaw/i;
  const INTL_SRC = /reuters|associated press|\bap\b|afp|bbc|dw|deutsche welle|srf|nzz|tagesschau|zdf|spiegel|al jazeera|france ?24|guardian|new york times|washington post|economist|ft\.com|financial times|le monde/i;
  const OFF_SRC = /gov|ministry|ministerium|un\.org|united nations|unhcr|ocha|krg\.org|state department|auswärtiges amt|eda\.admin/i;
  const srcType = s => KURD_SRC.test(s) ? ['kurdisch', '#e7cb92'] : INTL_SRC.test(s) ? ['international', '#8fa7ff'] : OFF_SRC.test(s) ? ['offiziell', '#5fcf8f'] : ['weitere', 'rgba(239,233,221,.5)'];
  const toks = t => new Set(String(t).toLowerCase().replace(/[^a-zäöüçşêîû0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 4));
  function cluster(arts) {
    const cl = [];
    arts.forEach(a => { const T = toks(a.t); let best = null, bs = 0; cl.forEach(c => { let o = 0; T.forEach(w => c.T.has(w) && o++); const sc = o / Math.max(3, Math.min(T.size, c.T.size)); if (sc > bs) { bs = sc; best = c; } }); if (best && bs >= .34) { best.items.push(a); T.forEach(w => best.T.add(w)); } else cl.push({ T, items: [a] }); });
    return cl.map(c => ({ ...c, quellen: [...new Set(c.items.map(i => (i.s || '').toLowerCase()))].filter(Boolean) })).sort((a, b) => b.quellen.length - a.quellen.length || b.items.length - a.items.length);
  }
  let kreg = 'basur';
  async function kurdistan() {
    const R = REG[kreg];
    B().innerHTML = `${LIVE}<div class="regs">${Object.entries(REG).map(([k, r]) => `<button data-r="${k}" class="${k === kreg ? 'on' : ''}">${r.n}</button>`).join('')}</div><p class="vs">${R.d} · Nachrichten werden live aus mehreren Quellen gesammelt und verglichen.</p><p class="vs">Lade …</p>`;
    B().querySelectorAll('[data-r]').forEach(b => b.onclick = () => { kreg = b.dataset.r; kurdistan(); });
    if (window.GLOBE && GLOBE.on) GLOBE.flyTo(R.lon, R.lat, 2.2);
    const d = await (await fetch(API + 'search?q=' + encodeURIComponent(R.q))).json();
    const arts = (d.artikel || []).slice(0, 50), cl = cluster(arts);
    const typen = {}; arts.forEach(a => { const t = srcType(a.s || '')[0]; typen[t] = (typen[t] || 0) + 1; });
    const byDay = {}; arts.forEach(a => { const k = a.d ? new Date(a.d).toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric', month: 'short' }) : 'ohne Datum'; (byDay[k] = byDay[k] || []).push(a); });
    B().innerHTML = `${LIVE}<div class="regs">${Object.entries(REG).map(([k, r]) => `<button data-r="${k}" class="${k === kreg ? 'on' : ''}">${r.n}</button>`).join('')}</div>
      <p class="vs">${R.d} · ${arts.length} Meldungen · Stand ${new Date(d.stand || Date.now()).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}</p>
      <div class="kpi">${Object.entries(typen).map(([t, n]) => `<div><small>Quellen ${t}</small><b>${n}</b></div>`).join('')}</div>
      <button class="vbtn" id="kexp">JARVIS: Was bedeutet das für ${R.n}?</button><div id="kexpo"></div>
      <h3 class="vk" style="margin-top:14px">Themen im Quellenvergleich</h3>
      ${cl.slice(0, 10).map(c => `<div class="vitem"><div class="vih"><b>${esc(c.items[0].t)}</b></div>
        <p class="vs">${c.quellen.length >= 2 ? `<span class="good">● von ${c.quellen.length} verschiedenen Quellen berichtet</span>` : '<span class="warn">● nur eine Quelle – nicht unabhängig bestätigt</span>'}</p>
        ${c.items.slice(0, 4).map(i => { const [t, col] = srcType(i.s || ''); return `<p class="vs"><a href="${esc(i.u)}" target="_blank" rel="noopener" style="color:inherit">${esc(i.s || 'Quelle')}</a><span class="src" style="color:${col}">${t}</span></p>`; }).join('')}</div>`).join('')}
      <details class="vadd"><summary>Zeitleiste</summary>${Object.entries(byDay).map(([k, l]) => `<p class="vk" style="margin-top:8px">${k}</p>${l.slice(0, 6).map(a => `<p class="vs">· ${esc(a.t)} <i>(${esc(a.s)})</i></p>`).join('')}`).join('')}</details>
      <details class="vadd"><summary>Übersetzen (Kurmancî · Soranî · Deutsch · Englisch · Arabisch · Türkisch)</summary>
        <textarea id="ktx" rows="3" placeholder="Text einfügen …"></textarea>
        <select id="kto"><option>Deutsch</option><option>Kurmancî (lateinisch)</option><option>Soranî (arabische Schrift)</option><option>Englisch</option><option>Arabisch</option><option>Türkisch</option></select>
        <button class="vbtn alt" id="ktr">Übersetzen</button><p id="kout"></p><p class="vs">Maschinelle Übersetzung – bei wichtigen Texten bitte von Muttersprachlern prüfen lassen.</p></details>
      <p class="vs">Hinweis: „mehrere Quellen“ heisst nur, dass verschiedene Medien darüber berichten – nicht, dass jede Aussage stimmt. Politische Aussagen sind keine Fakten.</p>`;
    B().querySelectorAll('[data-r]').forEach(b => b.onclick = () => { kreg = b.dataset.r; kurdistan(); });
    B().querySelector('#kexp').onclick = async () => {
      const o = B().querySelector('#kexpo'); o.innerHTML = '<p class="vs">JARVIS analysiert …</p>';
      const heads = cl.slice(0, 12).map(c => `- ${c.items[0].t} [${c.quellen.length} Quellen: ${c.quellen.slice(0, 4).join(', ')}]`).join('\n');
      const t = await brain(`Region: ${R.n} (${R.d}). Aktuelle Schlagzeilen mit Anzahl unabhängiger Quellen:\n${heads}\n\nErkläre dem Boss in 6–9 Sätzen, was davon wichtig ist und welche Auswirkungen das auf ${R.n} und die kurdischen Regionen haben KÖNNTE. Trenne klar: was mehrfach berichtet ist, was nur eine Quelle meldet, und was politische Aussagen sind. Keine eigenen Fakten erfinden, nur aus diesen Schlagzeilen ableiten, Unsicherheit offen benennen. Neutral bleiben.`);
      o.innerHTML = `<div class="vitem"><p>${esc(t)}</p><button class="vbtn alt" id="kread">▶ Vorlesen</button></div>`; o.querySelector('#kread').onclick = () => window.VOICE && VOICE.say(t);
    };
    B().querySelector('#ktr').onclick = async () => { const tx = B().querySelector('#ktx').value.trim(); if (!tx) return; B().querySelector('#kout').textContent = '…'; B().querySelector('#kout').textContent = await brain(`Übersetze folgenden Text genau und natürlich ins ${B().querySelector('#kto').value}. Gib nur die Übersetzung aus:\n\n${tx}`); };
    if (window.GLOBE) GLOBE.setLayer('pts', cl.slice(0, 1).length ? [{ lon: R.lon, lat: R.lat, s: 14, c: [1, .85, .5] }] : []);
  }

  /* =================== FINANZEN =================== */
  const INTV = { monatlich: 1, 'alle 2 Monate': 1 / 2, quartalsweise: 1 / 3, halbjährlich: 1 / 6, jährlich: 1 / 12 };
  const FKAT = ['Wohnen', 'Krankenkasse', 'Versicherung', 'Steuern', 'Mobilfunk & Internet', 'Fahrzeug', 'Kredit/Leasing', 'Säule 3a', 'Abo', 'Sonstiges'];
  let fin = null;
  async function finLoad() { const d = await rec.list('finanzen'); fin = { ein: [], fix: [], rech: [], ziel: [], reserve: null }; d.eintraege.forEach(e => { const x = { id: e.id, ...e.data }; if (e.typ === 'einnahme') fin.ein.push(x); if (e.typ === 'fix') fin.fix.push(x); if (e.typ === 'rechnung') fin.rech.push(x); if (e.typ === 'ziel') fin.ziel.push(x); if (e.typ === 'reserve') fin.reserve = x; }); return fin; }
  const monat = f => (f.betrag || 0) * (INTV[f.intervall] ?? 1);
  function finCalc(f, sz = {}) {
    const ein = f.ein.reduce((s, e) => s + (e.betrag || 0), 0) + (sz.mehr || 0);
    const fix = f.fix.reduce((s, x) => s + monat(x), 0) * (1 - (sz.spar || 0) / 100) + (sz.kredit || 0);
    const offen = f.rech.filter(r => !r.bezahlt), bald = offen.filter(r => r.faellig && days(r.faellig) <= 30).sort((a, b) => new Date(a.faellig) - new Date(b.faellig));
    const frei = ein - fix, res = f.reserve && f.reserve.betrag;
    return { ein, fix, frei, bald, offenSumme: offen.reduce((s, r) => s + (r.betrag || 0), 0), reserveMonate: fix && res != null ? res / fix : null };
  }
  async function finanzen() {
    if (await needLogin()) return; await finLoad();
    const c = finCalc(fin);
    const kats = {}; fin.fix.forEach(x => kats[x.kategorie || 'Sonstiges'] = (kats[x.kategorie || 'Sonstiges'] || 0) + monat(x));
    B().innerHTML = `${EIGEN}
      <div class="mkt" id="fmkt"><span class="vs">Märkte werden geladen …</span></div>
      ${SHOT('Rechnung, Beleg oder Lohnabrechnung fotografieren', 'Betrag, Fälligkeit und Anbieter werden ausgelesen – du wählst, was gespeichert wird.')}
      <div class="kpi"><div><small>Einnahmen netto / Monat</small><b>${chf(c.ein)}</b></div><div><small>Fixkosten / Monat</small><b>${chf(c.fix)}</b></div>
        <div><small>Frei verfügbar</small><b class="${c.frei < 0 ? 'bad' : 'good'}">${chf(c.frei)}</b></div><div><small>Notfallreserve</small><b>${c.reserveMonate == null ? '–' : c.reserveMonate.toFixed(1) + ' Monate'}</b></div></div>
      ${c.bald.length ? `<p class="warn">Fällig in den nächsten 30 Tagen:</p>${c.bald.map(r => `<div class="vrow vlog"><span>${esc(r.name)}</span><span>${dstr(r.faellig)} ${days(r.faellig) < 0 ? '<span class="bad">überfällig</span>' : `(in ${days(r.faellig)} T.)`}</span><span class="num">${chf(r.betrag)}</span></div>`).join('')}` : '<p class="vs">Keine Rechnungen in den nächsten 30 Tagen erfasst.</p>'}
      ${Object.keys(kats).length ? `<p class="vk" style="margin-top:12px">Fixkosten nach Bereich</p>${Object.entries(kats).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="vs" style="margin-top:6px">${esc(k)} <span style="float:right">${chf(v)}</span><div class="bar"><i style="width:${Math.min(100, v / c.fix * 100)}%"></i></div></div>`).join('')}` : ''}
      <details class="vadd"><summary>Szenarien durchrechnen</summary>
        <label class="vs">Fixkosten senken um <b id="szs">0</b> %</label><input type="range" id="sz1" min="0" max="40" value="0">
        <label class="vs">Neue monatliche Rate (z. B. Kredit/Leasing) CHF</label><input type="number" id="sz2" inputmode="decimal" value="0">
        <label class="vs">Zusätzliches Einkommen CHF / Monat</label><input type="number" id="sz3" inputmode="decimal" value="0">
        <div id="szo" class="kpi"></div><p class="vs">Rechnung nur mit deinen erfassten Zahlen – keine Anlage- oder Steuerberatung.</p></details>
      ${['einnahme', 'fix', 'rechnung', 'ziel'].map(t => listBlock(t)).join('')}
      <details class="vadd"><summary>Notfallreserve</summary>${form([['betrag', 'Aktueller Betrag CHF', 'number']], fin.reserve || {})}<button class="vbtn alt" data-save="reserve">Speichern</button></details>
      <details class="vadd"><summary>↥ Kontoauszug analysieren (CSV)</summary><p class="vs">CSV-Export deiner Bank (UBS, PostFinance, Raiffeisen, ZKB, Neon, Revolut …). Die Buchungen werden nur hier auf dem iPhone ausgewertet und <b>nicht gespeichert</b>.</p><input type="file" id="fcsv" accept=".csv,.txt"><div id="fcsvo"></div></details>`;
    const sz = () => { const s = { spar: +B().querySelector('#sz1').value, kredit: num(B().querySelector('#sz2').value) || 0, mehr: num(B().querySelector('#sz3').value) || 0 }; B().querySelector('#szs').textContent = s.spar; const r = finCalc(fin, s); B().querySelector('#szo').innerHTML = `<div><small>Frei pro Monat</small><b class="${r.frei < 0 ? 'bad' : 'good'}">${chf(r.frei)}</b></div><div><small>Veränderung</small><b>${chf(r.frei - c.frei)}</b></div><div><small>Pro Jahr frei</small><b>${chf(r.frei * 12)}</b></div><div><small>Reserve reicht</small><b>${r.reserveMonate == null ? '–' : r.reserveMonate.toFixed(1) + ' Mt.'}</b></div>`; };
    ['#sz1', '#sz2', '#sz3'].forEach(k => B().querySelector(k).oninput = sz); sz();
    wireLists('finanzen', finanzen);
    // Live-Märkte (Yahoo Finance, verzögert)
    fetch(API + 'quotes?s=EURCHF=X,CHF=X,%5ESSMI,GC=F').then(r => r.json()).then(m => { const box = B().querySelector('#fmkt'); if (!box) return; const N = { 'EURCHF=X': 'EUR → CHF', 'CHF=X': 'USD → CHF', '^SSMI': 'SMI', 'GC=F': 'Gold (USD)' };
      box.innerHTML = (m.kurse || []).filter(k => k.kurs != null).map(k => `<div><small>${N[k.s] || esc(k.n)}</small><b>${Number(k.kurs).toLocaleString('de-CH', { maximumFractionDigits: k.kurs < 10 ? 4 : 0 })}</b><i class="${k.pct >= 0 ? 'good' : 'bad'}">${k.pct > 0 ? '+' : ''}${k.pct ?? '–'} %</i></div>`).join('') + `<span class="src">LIVE · Yahoo Finance, verzögert</span>`; }).catch(() => {});
    // Schnellstart: typische Schweizer Fixkosten – du trägst nur den Betrag ein
    const fixBox = B().querySelector('[data-form="fix"]');
    if (fixBox) { const QS = [['Miete', 'Wohnen', 'monatlich'], ['Krankenkasse Grundversicherung', 'Krankenkasse', 'monatlich'], ['Serafe (Radio/TV-Abgabe)', 'Abos', 'jährlich', 335], ['Handy-Abo', 'Mobilfunk & Internet', 'monatlich'], ['Internet', 'Mobilfunk & Internet', 'monatlich'], ['Autoversicherung Audi S3', 'Mobilität', 'jährlich'], ['Autoversicherung BMW M235i', 'Mobilität', 'jährlich'], ['Motorfahrzeugsteuer Kanton Bern', 'Mobilität', 'jährlich'], ['Hausrat & Privathaftpflicht', 'Versicherungen', 'jährlich'], ['Steuern (Raten)', 'Steuern', 'monatlich'], ['Säule 3a', 'Sonstiges', 'monatlich'], ['Streaming & Abos', 'Abos', 'monatlich']];
      fixBox.insertAdjacentHTML('afterbegin', `<p class="vs">Schnellstart – antippen, Betrag ergänzen, speichern:</p><div class="chips">${QS.filter(q => !fin.fix.some(f => f.name === q[0])).map((q, i) => `<button class="chipq" data-q="${QS.indexOf(q)}">${esc(q[0])}</button>`).join('')}</div>`);
      fixBox.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const q = QS[+b.dataset.q]; const set = (k, v) => { const i = fixBox.querySelector(`[data-k="${k}"]`); if (i && v != null) i.value = v; }; set('name', q[0]); set('kategorie', q[1]); set('intervall', q[2]); set('betrag', q[3] ?? ''); const bi = fixBox.querySelector('[data-k="betrag"]'); bi && bi.focus(); });
      if (!fin.fix.length) fixBox.closest('details').open = true; }
    wireShot('finanzen', (d, o) => {
      const L = (d.eintraege || []).filter(x => x && x.betrag != null);
      o.innerHTML = L.length ? `<div class="vitem"><p class="vk">Gelesen – auswählen und übernehmen</p>${L.map((x, i) => `<label class="vrow vlog" style="gap:8px"><input type="checkbox" data-pick="${i}" checked style="width:auto;margin:0"><span>${esc(x.name || x.anbieter || 'Posten')} <span class="vs">${esc(x.typ)}${x.faellig ? ' · fällig ' + dstr(x.faellig) : ''}${x.intervall ? ' · ' + esc(x.intervall) : ''}</span></span><span class="num">${chf(x.betrag)}</span></label>`).join('')}<button class="vbtn" id="shok">Übernehmen</button></div>` : '<p class="vs">Kein Betrag erkannt – bitte schärferes Bild versuchen.</p>';
      const ok = o.querySelector('#shok'); if (ok) ok.onclick = async () => { for (const cb of o.querySelectorAll('[data-pick]:checked')) { const x = L[+cb.dataset.pick]; const t = ['rechnung', 'fix', 'einnahme'].includes(x.typ) ? x.typ : 'rechnung';
        const data = t === 'rechnung' ? { name: x.name || x.anbieter, betrag: x.betrag, faellig: x.faellig, bezahlt: false } : t === 'fix' ? { name: x.name || x.anbieter, anbieter: x.anbieter, betrag: x.betrag, intervall: x.intervall || 'monatlich', kategorie: x.kategorie || 'Sonstiges' } : { name: x.name || x.anbieter, betrag: x.betrag };
        await rec.save('finanzen', t, data); } msg('Übernommen.'); finanzen(); };
    });
    B().querySelector('[data-save=reserve]').onclick = async e => { const d = readForm(e.target.parentElement); await rec.save('finanzen', 'reserve', d, fin.reserve && fin.reserve.id); msg('Gespeichert.'); finanzen(); };
    B().querySelector('#fcsv').onchange = async ev => { const f = ev.target.files[0]; if (f) analyseCSV(await f.text()); };
  }
  const LISTS = {
    einnahme: { t: 'Einnahmen', f: [['name', 'Bezeichnung (z. B. Lohn Onlyhair netto)'], ['betrag', 'Betrag netto CHF / Monat', 'number']], show: x => `${esc(x.name)}<span style="float:right">${chf(x.betrag)}</span>` },
    fix: { t: 'Fixkosten & Verträge', f: [['name', 'Bezeichnung (z. B. Miete, Swisscom, Krankenkasse)'], ['anbieter', 'Anbieter'], ['betrag', 'Betrag CHF', 'number'], ['intervall', 'Intervall', 'select', Object.keys(INTV)], ['kategorie', 'Bereich', 'select', FKAT], ['faellig_tag', 'Fällig am (Tag im Monat)', 'number'], ['vertrag_ende', 'Vertrag kündbar bis / endet', 'date']],
      show: x => `${esc(x.name)} <span class="vs">${esc(x.anbieter || '')} · ${esc(x.intervall)}</span><span style="float:right">${chf(x.betrag)}</span>${x.vertrag_ende && days(x.vertrag_ende) < 60 && days(x.vertrag_ende) >= 0 ? `<br><span class="warn">Kündigungsfrist/Ende in ${days(x.vertrag_ende)} Tagen – jetzt vergleichen?</span>` : ''}` },
    rechnung: { t: 'Rechnungen', f: [['name', 'Wofür'], ['betrag', 'Betrag CHF', 'number'], ['faellig', 'Fällig am', 'date'], ['bezahlt', 'Status', 'select', ['offen', 'bezahlt']]],
      show: x => `${esc(x.name)} <span class="vs">${dstr(x.faellig)}</span><span style="float:right" class="${x.bezahlt ? 'good' : ''}">${chf(x.betrag)}${x.bezahlt ? ' ✓' : ''}</span>`, pre: d => ({ ...d, bezahlt: d.bezahlt === 'bezahlt' }) },
    ziel: { t: 'Sparziele', f: [['name', 'Ziel (z. B. Wohnungseinrichtung)'], ['ziel', 'Zielbetrag CHF', 'number'], ['aktuell', 'Schon gespart CHF', 'number']], show: x => `${esc(x.name)}<span style="float:right">${chf(x.aktuell)} / ${chf(x.ziel)}</span><div class="bar"><i style="width:${Math.min(100, (x.aktuell || 0) / (x.ziel || 1) * 100)}%"></i></div>` },
  };
  function listBlock(t) {
    const L = LISTS[t], items = { einnahme: fin.ein, fix: fin.fix, rechnung: fin.rech, ziel: fin.ziel }[t];
    return `<details class="vadd"><summary>${L.t} (${items.length})</summary>${items.map(x => `<div class="vitem"><div>${L.show(x)}</div><div class="vact"><button data-edit="${t}:${x.id}">bearbeiten</button><button data-del="${x.id}">löschen</button></div></div>`).join('')}
      <div class="vadd" data-form="${t}">${form(L.f.map(f => f), {})}<button class="vbtn alt" data-add="${t}">+ Hinzufügen</button></div></details>`;
  }
  function wireLists(m, reload) {
    B().querySelectorAll('[data-add]').forEach(b => b.onclick = async () => { const t = b.dataset.add, L = LISTS[t] || VLISTS[t]; let d = readForm(b.parentElement); if (L.pre) d = L.pre(d); const id = b.dataset.id; if (!Object.values(d).some(v => v !== '' && v != null)) return msg('Bitte ausfüllen.'); await rec.save(m, t, d, id ? +id : undefined); msg('Gespeichert.'); reload(); });
    B().querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Endgültig löschen?')) return; await rec.del(m, +b.dataset.del); msg('Gelöscht.'); reload(); });
    B().querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
      const [t, id] = b.dataset.edit.split(':'), all = m === 'finanzen' ? [...fin.ein, ...fin.fix, ...fin.rech, ...fin.ziel] : (cars || []).flatMap(c => [c, ...(c.log || [])]);
      const x = all.find(i => i.id === +id); const box = B().querySelector(`[data-form="${t}"]`); if (!x || !box) return;
      box.querySelectorAll('[data-k]').forEach(i => { const v = x[i.dataset.k]; if (i.tagName === 'SELECT') { if (t === 'rechnung' && i.dataset.k === 'bezahlt') i.value = v ? 'bezahlt' : 'offen'; else if (v) i.value = v; } else i.value = v ?? ''; });
      const btn = box.querySelector('[data-add]'); btn.dataset.id = id; btn.textContent = 'Änderung speichern'; box.closest('details').open = true; box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }
  const CAT = [[/migros|coop|denner|aldi|lidl|volg|spar\b/i, 'Lebensmittel'], [/sbb|bls|bernmobil|postauto|tpf/i, 'ÖV'], [/swisscom|salt|sunrise|wingo|yallo/i, 'Mobilfunk & Internet'], [/css|helsana|swica|sanitas|visana|concordia|kpt|assura|groupe mutuel|atupri|ökk/i, 'Krankenkasse'], [/miete|verwaltung|immobilien|wincasa|livit/i, 'Wohnen'], [/steuer|steuerverwaltung/i, 'Steuern'], [/swiss ?life|axa|mobiliar|zurich|allianz|generali|baloise|helvetia|vaudoise/i, 'Versicherung'], [/shell|bp|avia|socar|migrol|tamoil|agrola|coop pronto/i, 'Tanken'], [/galaxus|digitec|zalando|amazon|ikea|interdiscount|media ?markt|brack|conforama/i, 'Einkauf'], [/netflix|spotify|apple|google|disney|youtube|microsoft|adobe|openai|anthropic/i, 'Abo'], [/restaurant|mcdonald|burger|starbucks|cafe|bar\b|pizza/i, 'Restaurant'], [/twint/i, 'TWINT']];
  function analyseCSV(t) {
    const rows = parseCSV(t).map(r => { const amt = num(pick(r, ['betrag', 'amount', 'belastung', 'debit', 'saldo änderung', 'chf'])) ?? (num(pick(r, ['gutschrift', 'credit'])) || 0) - (num(pick(r, ['lastschrift', 'belastung'])) || 0); return { d: pDate(pick(r, ['datum', 'date', 'buchung', 'valuta'])), txt: String(pick(r, ['text', 'beschreibung', 'description', 'avis', 'empfänger', 'buchungstext', 'details']) || ''), amt }; }).filter(r => r.amt != null && r.txt);
    const o = B().querySelector('#fcsvo'); if (!rows.length) { o.innerHTML = '<p class="bad">Konnte die Datei nicht lesen – bitte CSV-Export mit Spalten Datum, Text, Betrag.</p>'; return; }
    const out = rows.filter(r => r.amt < 0), byCat = {}; out.forEach(r => { const c = (CAT.find(([re]) => re.test(r.txt)) || [0, 'Sonstiges'])[1]; byCat[c] = (byCat[c] || 0) - r.amt; });
    const months = new Set(rows.filter(r => r.d).map(r => r.d.getFullYear() + '-' + r.d.getMonth())).size || 1;
    const key = s => s.toLowerCase().replace(/\d+/g, '').replace(/\s+/g, ' ').trim().slice(0, 28), grp = {}; out.forEach(r => { const k = key(r.txt); (grp[k] = grp[k] || []).push(r); });
    const rec2 = Object.entries(grp).filter(([, l]) => l.length >= 2 && new Set(l.map(x => x.d && x.d.getMonth())).size >= 2).map(([k, l]) => ({ name: l[0].txt.slice(0, 40), betrag: Math.round(-l.reduce((s, x) => s + x.amt, 0) / l.length * 100) / 100, n: l.length })).sort((a, b) => b.betrag - a.betrag).slice(0, 12);
    o.innerHTML = `<p class="vs">${rows.length} Buchungen über ${months} Monat(e) ausgewertet.</p><p class="vk">Ausgaben pro Monat (Ø)</p>${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="vrow vlog"><span>${k}</span><span class="num">${chf(v / months)}</span></div>`).join('')}
      ${rec2.length ? `<p class="vk" style="margin-top:10px">Wiederkehrende Zahlungen erkannt</p>${rec2.map((r, i) => `<div class="vrow vlog"><span>${esc(r.name)} <span class="vs">${r.n}×</span></span><span class="num">${chf(r.betrag)}</span><button class="vlink" data-take="${i}">übernehmen</button></div>`).join('')}` : ''}`;
    o.querySelectorAll('[data-take]').forEach(b => b.onclick = async () => { const r = rec2[+b.dataset.take]; await rec.save('finanzen', 'fix', { name: r.name, betrag: r.betrag, intervall: 'monatlich', kategorie: 'Sonstiges' }); b.textContent = '✓'; b.disabled = true; });
  }

  /* =================== FAHRZEUGE =================== */
  let cars = null;
  const SEED = [{ name: 'Audi S3 Sportback', modell: '8Y', farbe: 'Weiss', jahr: 2021 }, { name: 'BMW M235i Gran Coupé', modell: 'F44', farbe: 'Schwarz', jahr: 2020 }];
  // Herstellerangaben (Serienstand des Modelljahrs) – öffentlich, keine Schätzung
  const SPEC = [
    [/audi.*s3/i, { Motor: '2.0 TFSI, 4 Zylinder Turbo', Leistung: '310 PS (228 kW)', Drehmoment: '400 Nm', Antrieb: 'quattro (Allrad)', Getriebe: '7-Gang S tronic', '0–100 km/h': '4,8 s', Spitze: '250 km/h (abgeregelt)', Tank: '55 Liter', Kraftstoff: 'Super Plus 98', App: 'myAudi' }],
    [/bmw.*m235/i, { Motor: '2.0 Liter 4 Zylinder Turbo', Leistung: '306 PS (225 kW)', Drehmoment: '450 Nm', Antrieb: 'xDrive (Allrad)', Getriebe: '8-Gang Steptronic Sport', '0–100 km/h': '4,9 s', Spitze: '250 km/h (abgeregelt)', Tank: '50 Liter', Kraftstoff: 'Super Plus 98 empfohlen', App: 'My BMW' }],
  ];
  const specOf = c => (SPEC.find(([re]) => re.test(c.name)) || [0, null])[1];
  const VLISTS = { log: { pre: d => d } };
  async function carLoad() {
    let d = await rec.list('fahrzeuge');
    if (!d.eintraege.some(e => e.typ === 'auto')) { for (const c of SEED) await rec.save('fahrzeuge', 'auto', c); d = await rec.list('fahrzeuge'); }
    cars = d.eintraege.filter(e => e.typ === 'auto').map(e => ({ id: e.id, ...e.data, log: [] }));
    d.eintraege.filter(e => e.typ === 'log').forEach(e => { const c = cars.find(c => c.id === e.data.auto); if (c) c.log.push({ id: e.id, ...e.data }); });
    return cars;
  }
  function carWarn(c) {
    const w = [], m = new Date().getMonth() + 1;
    if (c.service_datum && days(c.service_datum) <= 30) w.push(days(c.service_datum) < 0 ? `Service überfällig seit ${-days(c.service_datum)} Tagen` : `Service in ${days(c.service_datum)} Tagen`);
    if (c.service_km && c.km && c.service_km - c.km <= 1500) w.push(`Service in ${Math.max(0, c.service_km - c.km).toLocaleString('de-CH')} km`);
    if (c.mfk && days(c.mfk) <= 60) w.push(`MFK ${days(c.mfk) < 0 ? 'überfällig' : 'in ' + days(c.mfk) + ' Tagen'}`);
    if (c.vers_ende && days(c.vers_ende) <= 45 && days(c.vers_ende) >= 0) w.push(`Versicherung läuft in ${days(c.vers_ende)} Tagen aus – Angebote vergleichen?`);
    if (c.reifen === 'Sommerreifen' && (m >= 10 || m <= 3)) w.push('Sommerreifen montiert – Faustregel „O bis O“ (Oktober bis Ostern) empfiehlt Winterreifen');
    if (c.reifen === 'Winterreifen' && m >= 4 && m <= 9) w.push('Winterreifen montiert – Zeit für Sommerreifen');
    return w;
  }
  async function fahrzeuge() {
    if (await needLogin()) return; await carLoad();
    const F = [['km', 'Kilometerstand', 'number'], ['service_datum', 'Nächster Service (Datum)', 'date'], ['service_km', 'Nächster Service bei km', 'number'], ['mfk', 'Nächste MFK', 'date'], ['reifen', 'Aktuell montiert', 'select', ['', 'Sommerreifen', 'Winterreifen', 'Ganzjahresreifen']], ['reifen_druck', 'Reifendruck (bar, laut Türsäule)'], ['vers', 'Versicherung (Anbieter)'], ['praemie', 'Prämie CHF / Jahr', 'number'], ['vers_ende', 'Versicherung läuft bis', 'date'], ['wert', 'Geschätzter Wert CHF', 'number'], ['parkplatz', 'Parkposition / Notiz']];
    B().innerHTML = `${EIGEN}
      ${SHOT('Screenshot aus myAudi / My BMW übernehmen', 'Reichweite, Tank, Kilometer, Zustand und Warnungen werden ausgelesen – du bestätigst, dann gespeichert. (myAudi und My BMW haben keine offene Schnittstelle.)')}
      ${cars.map(c => { const w = carWarn(c), kosten = c.log.reduce((s, l) => s + (l.kosten || 0), 0) + (c.praemie || 0), L = c.live || {}, S = specOf(c);
        return `<div class="vitem"><div class="vih"><b>${esc(c.name)}</b><span class="vs">${esc(c.modell)} · ${esc(c.farbe)} · ${c.jahr}</span></div>
        <div class="kpi"><div><small>Kilometer</small><b>${c.km ? Number(c.km).toLocaleString('de-CH') : '–'}</b></div><div><small>Reifen</small><b style="font-size:15px">${esc(c.reifen || '–')}</b></div><div><small>Nächster Service</small><b style="font-size:15px">${c.service_datum ? dstr(c.service_datum) : c.service_km ? Number(c.service_km).toLocaleString('de-CH') + ' km' : '–'}</b></div><div><small>Kosten erfasst</small><b style="font-size:15px">${chf(kosten)}</b></div></div>
        ${L.gelesen ? `<div class="live"><div class="lv-h"><span class="dot"></span>Live-Stand aus ${esc(L.quelle_app || 'App')} · ${esc(L.stand || '')} · übernommen ${dstr(L.gelesen)}</div>
          <div class="lv-g"><div><small>Reichweite</small><b>${L.reichweite_km != null ? L.reichweite_km + ' km' : '–'}</b></div><div><small>${L.akku_prozent != null ? 'Akku' : 'Tank'}</small><b>${L.tank_prozent != null ? L.tank_prozent + ' %' : L.akku_prozent != null ? L.akku_prozent + ' %' : '–'}</b></div><div><small>Zustand</small><b class="${(L.warnungen || []).length ? 'bad' : 'good'}">${val(L.zustand || ((L.warnungen || []).length ? 'Warnung' : 'In Ordnung'))}</b></div><div><small>Verriegelt</small><b>${L.verriegelt == null ? '–' : L.verriegelt ? 'Ja' : 'Nein'}</b></div></div>
          ${L.tank_prozent != null ? `<div class="bar big"><i style="width:${Math.min(100, L.tank_prozent)}%"></i></div>` : ''}${(L.warnungen || []).map(x => `<p class="warn">⚠︎ ${esc(x)}</p>`).join('')}</div>` : `<p class="vs">Noch kein Live-Stand – oben einen Screenshot aus ${S ? S.App : 'der Hersteller-App'} übernehmen.</p>`}
        ${w.map(x => `<p class="warn">⚠︎ ${esc(x)}</p>`).join('')}
        ${S ? `<details class="vadd" open><summary>Herstellerangaben</summary><div class="spec">${Object.entries(S).filter(([k]) => k !== 'App').map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>${S.Tank && L.tank_prozent != null ? `<p class="vs">≈ ${Math.round(parseInt(S.Tank) * L.tank_prozent / 100)} Liter im Tank (aus ${L.tank_prozent} % von ${S.Tank}).</p>` : ''}</details>` : ''}
        <details class="vadd"><summary>Daten bearbeiten</summary><div data-car="${c.id}">${form(F, c)}<button class="vbtn alt" data-csave="${c.id}">Speichern</button></div></details>
        <details class="vadd"><summary>Service, Reparaturen & Kosten (${c.log.length})</summary>${c.log.slice().reverse().map(l => `<div class="vrow vlog"><span>${dstr(l.datum)} · ${esc(l.art)}<br><span class="vs">${esc(l.notiz || '')}${l.km ? ' · ' + Number(l.km).toLocaleString('de-CH') + ' km' : ''}</span></span><span class="num">${chf(l.kosten)}</span><button class="vlink" data-ldel="${l.id}">✕</button></div>`).join('')}
          <div data-log="${c.id}">${form([['datum', 'Datum', 'date'], ['art', 'Art', 'select', ['Service', 'Reparatur', 'Reifenwechsel', 'MFK', 'Tanken', 'Versicherung', 'Sonstiges']], ['km', 'km', 'number'], ['kosten', 'Kosten CHF', 'number'], ['notiz', 'Notiz']])}<button class="vbtn alt" data-ladd="${c.id}">+ Eintrag</button></div></details></div>`; }).join('')}
      <button class="vbtn alt" id="cnew">+ Weiteres Fahrzeug</button>`;
    B().querySelectorAll('[data-csave]').forEach(b => b.onclick = async () => { const c = cars.find(x => x.id === +b.dataset.csave), d = readForm(b.parentElement); const { id, log, ...rest } = c; await rec.save('fahrzeuge', 'auto', { ...rest, ...d }, c.id); msg('Gespeichert.'); fahrzeuge(); });
    B().querySelectorAll('[data-ladd]').forEach(b => b.onclick = async () => { const d = readForm(b.parentElement); if (!d.datum) return msg('Datum fehlt.'); await rec.save('fahrzeuge', 'log', { ...d, auto: +b.dataset.ladd }); const c = cars.find(x => x.id === +b.dataset.ladd); if (d.km && (!c.km || d.km > c.km)) { const { id, log, ...rest } = c; await rec.save('fahrzeuge', 'auto', { ...rest, km: d.km }, c.id); } msg('Eingetragen.'); fahrzeuge(); });
    B().querySelectorAll('[data-ldel]').forEach(b => b.onclick = async () => { if (!confirm('Eintrag löschen?')) return; await rec.del('fahrzeuge', +b.dataset.ldel); fahrzeuge(); });
    wireShot('fahrzeuge', (d, o) => {
      const guess = cars.find(c => d.fahrzeug && c.name.toLowerCase().split(' ')[0] === String(d.fahrzeug).toLowerCase().split(' ')[0]) || cars[0];
      const rows = [['Fahrzeug', d.fahrzeug], ['Reichweite', d.reichweite_km != null ? d.reichweite_km + ' km' : null], ['Tank', d.tank_prozent != null ? d.tank_prozent + ' %' : null], ['Akku', d.akku_prozent != null ? d.akku_prozent + ' %' : null], ['Kilometerstand', d.km], ['Service in', d.service_in_tagen != null ? d.service_in_tagen + ' Tagen' : d.service_in_km != null ? d.service_in_km + ' km' : null], ['Zustand', d.zustand], ['Verriegelt', d.verriegelt == null ? null : d.verriegelt ? 'Ja' : 'Nein'], ['Warnungen', (d.warnungen || []).join(', ') || null], ['Stand', d.stand]].filter(r => r[1] != null && r[1] !== '');
      o.innerHTML = `<div class="vitem"><p class="vk">Gelesen – bitte prüfen</p>${rows.map(([k, v]) => `<div class="vrow vlog"><span>${k}</span><span class="num">${esc(v)}</span></div>`).join('') || '<p class="vs">Nichts Lesbares gefunden.</p>'}
        <label class="vs">Für welches Fahrzeug?</label><select id="shcar">${cars.map(c => `<option value="${c.id}" ${c === guess ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><button class="vbtn" id="shok">Übernehmen</button></div>`;
      o.querySelector('#shok').onclick = async () => {
        const c = cars.find(x => x.id === +o.querySelector('#shcar').value), { id, log, ...rest } = c, now = new Date();
        const upd = { ...rest, live: { reichweite_km: d.reichweite_km ?? null, tank_prozent: d.tank_prozent ?? null, akku_prozent: d.akku_prozent ?? null, zustand: d.zustand || null, verriegelt: d.verriegelt ?? null, warnungen: d.warnungen || [], stand: d.stand || null, quelle_app: d.quelle_app || (specOf(c) || {}).App || null, gelesen: now.toISOString() } };
        if (d.km) upd.km = d.km;
        if (d.service_in_tagen != null) upd.service_datum = new Date(now.getTime() + d.service_in_tagen * 864e5).toISOString().slice(0, 10);
        if (d.service_in_km != null && (d.km || c.km)) upd.service_km = (d.km || c.km) + d.service_in_km;
        await rec.save('fahrzeuge', 'auto', upd, c.id); msg('Übernommen.'); fahrzeuge();
      };
    });
    B().querySelector('#cnew').onclick = async () => { const n = prompt('Fahrzeug (z. B. „VW Golf R, blau, 2022“)'); if (!n) return; await rec.save('fahrzeuge', 'auto', { name: n, modell: '', farbe: '', jahr: '' }); fahrzeuge(); };
  }

  /* =================== ONLYHAIR =================== */
  const STANDORTE = ['Shoppyland', 'Köniz', 'Münsingen', 'Thun'];
  // Öffentliche Angaben von onlyhair.ch (Standorte & Preise, Stand Dez. 2026)
  const FILIALEN = [
    { k: 'Köniz', n: 'EKZ Migros Bläuacker', a: 'Bläuacker 10, 3098 Köniz', tel: '031 972 47 57', mail: 'koeniz@onlyhair.ch', h: [[1, 4, '08:00', '20:00'], [5, 5, '08:00', '21:00'], [6, 6, '07:30', '17:00']], book: 'https://www.salonkee.ch/salon/onlyhair-koeniz' },
    { k: 'Shoppyland', n: 'EKZ Shoppyland Schönbühl', a: 'Industriestrasse 10, 3321 Schönbühl', tel: '031 859 25 33', mail: 'shoppyland@onlyhair.ch', h: [[1, 4, '09:00', '19:00'], [5, 5, '09:00', '21:00'], [6, 6, '08:00', '17:00']], book: 'https://www.salonkee.ch/salon/onlyhair-shoppyland' },
    { k: 'Thun', n: 'EKZ Migros Oberland', a: 'Talackerstrasse 62, 3604 Thun', tel: '033 335 74 64', mail: 'thun@onlyhair.ch', h: [[1, 4, '08:00', '19:00'], [5, 5, '09:00', '21:00'], [6, 6, '07:30', '17:00']], book: 'https://salonkee.ch/salon/onlyhair-thun' },
    { k: 'Münsingen', n: 'EKZ Migros Münsingen', a: 'Bahnhofplatz 5, 3110 Münsingen', tel: '031 533 01 01', mail: 'ohm@onlyhair.ch', h: [[1, 4, '08:00', '20:00'], [5, 5, '08:00', '21:00'], [6, 6, '08:00', '17:00']], book: 'https://www.salonkee.ch/salon/onlyhair-munsingen' },
  ];
  const PREISLISTE = [['Damen & Herren', [['Only Cut', 48], ['Haurbrush Plus', 31], ['Design Highlights', 49], ['Hairwash & Brushing', 46], ['Langhaarzuschlag', 19]]], ['Kids & Teens', [['bis 5 Jahre', 20], ['6–12 Jahre', 25], ['13–15 Jahre', 30], ['16–19 Jahre', 36]]]];
  const zh = () => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Zurich' })); return { wd: d.getDay(), min: d.getHours() * 60 + d.getMinutes() }; };
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  function offen(f) {
    const { wd, min } = zh(), heute = f.h.find(([a, b]) => wd >= a && wd <= b);
    if (heute && min >= toMin(heute[2]) && min < toMin(heute[3])) { const rest = toMin(heute[3]) - min; return { ja: true, t: rest <= 60 ? `offen · schliesst in ${rest} min` : `offen bis ${heute[3]}` }; }
    for (let i = 0; i < 8; i++) { const d = (wd + i) % 7, x = f.h.find(([a, b]) => d >= a && d <= b); if (!x) continue; if (i === 0 && min >= toMin(x[2])) continue; return { ja: false, t: `geschlossen · öffnet ${i === 0 ? 'heute' : i === 1 ? 'morgen' : ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d]} ${x[2]}` }; }
    return { ja: false, t: 'geschlossen' };
  }
  const hText = f => f.h.map(([a, b, o, c]) => `${['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][a]}${a !== b ? '–' + ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][b] : ''} ${o}–${c}`).join(' · ') + ' · So geschlossen';
  async function onlyhair() {
    if (await needLogin()) return;
    const d = await rec.list('onlyhair');
    const preise = d.eintraege.filter(e => e.typ === 'preis').map(e => ({ id: e.id, ...e.data }));
    const ums = d.eintraege.filter(e => e.typ === 'umsatz').map(e => ({ id: e.id, ...e.data }));
    const dl = [...new Set(preise.map(p => p.dienstleistung))].sort();
    const P = (s, x) => { const p = preise.find(p => p.standort === s && p.dienstleistung === x); return p ? p.preis : null; };
    const abw = []; dl.forEach(x => { const ref = P('Shoppyland', x); if (ref == null) return; STANDORTE.slice(1).forEach(s => { const v = P(s, x); if (v != null && Math.abs(v - ref) >= .5) abw.push({ x, s, v, ref }); }); });
    const byM = {}; ums.forEach(u => { const k = (u.monat || '').slice(0, 7); byM[k] = byM[k] || {}; byM[k][u.standort] = byM[k][u.standort] || { dl: 0, pr: 0 }; byM[k][u.standort].dl += u.dienstleistung || 0; byM[k][u.standort].pr += u.produkte || 0; });
    const mon = Object.keys(byM).sort().slice(-6), maxT = Math.max(1, ...mon.flatMap(m => STANDORTE.map(s => byM[m][s] ? byM[m][s].dl + byM[m][s].pr : 0)));
    B().innerHTML = `${badge('GESCHÄFTSDATEN · GETRENNT VON PRIVAT', '#5fcf8f')} ${VERB}
      <p class="vk" style="margin-top:10px">Filialen ${LIVE} <span class="vs" style="letter-spacing:0;text-transform:none">· Angaben von onlyhair.ch</span></p>
      <div class="fil">${FILIALEN.map(f => { const o = offen(f); return `<div class="fc"><div class="fh"><b>${f.k}</b><span class="${o.ja ? 'op' : 'cl'}"><i></i>${o.t}</span></div><p class="vs">${f.n}<br>${f.a}</p><p class="vs hrs">${hText(f)}</p>
        <div class="fa"><a href="tel:${f.tel.replace(/\s/g, '')}">☎ ${f.tel}</a><a href="mailto:${f.mail}">✉︎ E-Mail</a><a href="${f.book}" target="_blank" rel="noopener">Salonkee ↗</a><a href="https://maps.apple.com/?q=${encodeURIComponent('Onlyhair ' + f.a)}" target="_blank" rel="noopener">Karte ↗</a><button class="vlink" data-3d="${esc(f.a)}">3D</button></div></div>`; }).join('')}</div>
      <details class="vadd"><summary>Offizielle Preisliste (onlyhair.ch · alle Filialen gleich)</summary>${PREISLISTE.map(([g, L]) => `<p class="vk" style="margin-top:8px">${g}</p>${L.map(([n, p]) => `<div class="vrow vlog"><span>${n}</span><span class="num">${chf(p)}</span></div>`).join('')}`).join('')}<p class="vs">Rabatt 10 % für Lernende & Studierende · Erwachsenentarif ab 20 Jahren · inkl. MwSt.</p><p class="warn">Hinweis: Auf der Website steht „Haurbrush Plus“ – vermutlich ein Tippfehler.</p>
        <button class="vbtn alt" id="oref">Als Referenzpreise für alle 4 Filialen übernehmen</button></details>
      <p class="vs">Social: <a href="https://www.instagram.com/onlyhairstylingclub/" target="_blank" rel="noopener">Instagram ↗</a> · <a href="https://www.facebook.com/onlyhairstylingclub" target="_blank" rel="noopener">Facebook ↗</a> · <a href="https://onlyhair.ch" target="_blank" rel="noopener">onlyhair.ch ↗</a></p>
      ${SHOT('Screenshot aus Salonkee übernehmen', 'Umsätze, Preise oder Tagesauslastung werden ausgelesen – du bestätigst. (Salonkee hat keine offene Schnittstelle.)')}
      <div class="kpi">${STANDORTE.map(s => `<div><small>${s}${s === 'Shoppyland' ? ' · Referenz' : ''}</small><b style="font-size:16px">${preise.filter(p => p.standort === s).length} Preise</b></div>`).join('')}</div>
      <p class="vk" style="margin-top:12px">Preisabweichungen zu Shoppyland</p>
      ${abw.length ? `<table><tr><th>Dienstleistung</th><th>Standort</th><th class="num">Preis</th><th class="num">Shoppyland</th></tr>${abw.map(a => `<tr><td>${esc(a.x)}</td><td>${a.s}</td><td class="num ${a.v > a.ref ? 'bad' : 'good'}">${chf(a.v)}</td><td class="num">${chf(a.ref)}</td></tr>`).join('')}</table>` : `<p class="vs">${dl.length ? 'Keine Abweichungen – alle erfassten Preise entsprechen Shoppyland.' : 'Noch keine Preise erfasst.'}</p>`}
      ${dl.length ? `<details class="vadd"><summary>Preisliste aller Standorte (${dl.length})</summary><table><tr><th>Dienstleistung</th>${STANDORTE.map(s => `<th class="num">${s.slice(0, 6)}</th>`).join('')}</tr>${dl.map(x => `<tr><td>${esc(x)}</td>${STANDORTE.map(s => { const v = P(s, x); return `<td class="num">${v == null ? '–' : v.toFixed(0)}</td>`; }).join('')}</tr>`).join('')}</table></details>` : ''}
      <details class="vadd"><summary>↥ Preise importieren (CSV aus Salonkee oder Excel)</summary><p class="vs">Spalten: Standort; Dienstleistung; Preis (optional Dauer). Bestehende Preise derselben Dienstleistung und Filiale werden ersetzt.</p><input type="file" id="ocsv" accept=".csv,.txt"><textarea id="otxt" rows="4" placeholder="Standort;Dienstleistung;Preis&#10;Shoppyland;Damen Schnitt kurz;79"></textarea><button class="vbtn alt" id="oimp">Importieren</button></details>
      <p class="vk" style="margin-top:12px">Umsatz pro Standort (letzte Monate)</p>
      ${mon.length ? mon.map(m => `<p class="vs" style="margin-top:8px">${m}</p>${STANDORTE.map(s => { const v = byM[m][s]; const t = v ? v.dl + v.pr : 0; return `<div class="vs">${s}<span style="float:right">${chf(t)}${v ? ` <i>(DL ${Math.round(v.dl / Math.max(1, t) * 100)} %)</i>` : ''}</span><div class="bar"><i style="width:${t / maxT * 100}%"></i></div></div>`; }).join('')}`).join('') : '<p class="vs">Noch keine Umsätze – Monatswerte unten eintragen oder per CSV importieren.</p>'}
      <details class="vadd"><summary>+ Monatsumsatz eintragen / ↥ CSV</summary><div data-form="umsatz">${form([['monat', 'Monat', 'month'], ['standort', 'Standort', 'select', STANDORTE], ['dienstleistung', 'Dienstleistungsumsatz CHF', 'number'], ['produkte', 'Produktverkauf CHF', 'number']])}<button class="vbtn alt" id="uadd">Speichern</button></div>
        <p class="vs">CSV mit Spalten Monat (JJJJ-MM); Standort; Dienstleistung; Produkte</p><input type="file" id="ucsv" accept=".csv,.txt"></details>
      <details class="vadd"><summary>Stelleninserat erstellen</summary>${form([['beruf', 'Stelle', 'text'], ['standort', 'Standort', 'select', STANDORTE.concat(['alle Standorte'])], ['pensum', 'Pensum (zwischen 40 und 100 %)', 'text']], { beruf: 'Coiffeur/Coiffeuse EFZ', pensum: '40–100 %' })}<button class="vbtn alt" id="ojob">Inserat schreiben</button><div id="ojobo"></div></details>
      <p class="vk" style="margin-top:14px">Branche aktuell ${LIVE}</p><div id="onews"><p class="vs">Lade Nachrichten …</p></div>
      <div class="vitem"><b>Dienstpläne</b> ${DEV}<p class="vs">Braucht deine Mitarbeitenden, Pensen und Öffnungszeiten – kommt als nächster Schritt.</p></div>
      <div class="vitem"><b>Samsung VXT Bildschirme</b> ${VERB}<p class="vs">Steuerung nur über das offizielle VXT-Konto möglich.</p></div>`;
    const importPreise = async t => { const rows = parseCSV(t).map(r => ({ standort: STANDORTE.find(s => String(pick(r, ['standort', 'filiale', 'salon', 'location']) || '').toLowerCase().includes(s.toLowerCase().slice(0, 4))), dienstleistung: String(pick(r, ['dienstleistung', 'service', 'leistung', 'name']) || '').trim(), preis: num(pick(r, ['preis', 'price', 'chf'])), dauer: pick(r, ['dauer', 'duration', 'min']) })).filter(r => r.standort && r.dienstleistung && r.preis != null);
      if (!rows.length) return msg('Keine gültigen Zeilen gefunden.');
      for (const r of rows) { const ex = preise.find(p => p.standort === r.standort && p.dienstleistung.toLowerCase() === r.dienstleistung.toLowerCase()); await rec.save('onlyhair', 'preis', r, ex && ex.id); }
      msg(rows.length + ' Preise importiert.'); onlyhair(); };
    B().querySelector('#ocsv').onchange = async e => { const f = e.target.files[0]; if (f) importPreise(await f.text()); };
    B().querySelector('#oimp').onclick = () => { const t = B().querySelector('#otxt').value.trim(); if (t) importPreise(t); };
    B().querySelectorAll('[data-3d]').forEach(b => b.onclick = () => { el.classList.remove('on'); window.CITY3D && CITY3D.open({ ort: b.dataset['3d'] }).catch(() => {}); });
    B().querySelector('#oref').onclick = async () => { if (!confirm('Offizielle Website-Preise für alle 4 Filialen als Referenz speichern? Bestehende gleichnamige Einträge werden ersetzt.')) return;
      for (const st of STANDORTE) for (const [, L] of PREISLISTE) for (const [n, pr] of L) { const ex = preise.find(x => x.standort === st && x.dienstleistung.toLowerCase() === n.toLowerCase()); await rec.save('onlyhair', 'preis', { standort: st, dienstleistung: n, preis: pr, quelle: 'onlyhair.ch' }, ex && ex.id); }
      msg('Preise übernommen.'); onlyhair(); };
    fetch(API + 'search?q=' + encodeURIComponent('Coiffeur Schweiz')).then(r => r.json()).then(d => { const box = B().querySelector('#onews'); if (!box) return; const L = (d.artikel || []).slice(0, 6); box.innerHTML = L.length ? L.map(a => `<a class="vrow vlog news" href="${esc(a.u || '#')}" target="_blank" rel="noopener"><span>${esc(a.t)}<br><span class="vs">${esc(a.s || '')}${a.zeit ? ' · ' + dstr(a.zeit) : ''}</span></span><span>↗</span></a>`).join('') : '<p class="vs">Gerade keine Meldungen.</p>'; }).catch(() => {});
    wireShot('onlyhair', (d, o) => {
      const U = (d.umsaetze || []).filter(u => u.standort), Pr = (d.preise || []).filter(p => p.dienstleistung && p.preis != null), Tm = d.termine;
      o.innerHTML = (U.length || Pr.length || (Tm && Tm.anzahl != null)) ? `<div class="vitem"><p class="vk">Gelesen – bitte prüfen</p>${U.map(u => `<div class="vrow vlog"><span>${esc(u.monat)} · ${esc(u.standort)}</span><span class="num">${chf((u.dienstleistung || 0) + (u.produkte || 0))}</span></div>`).join('')}${Pr.map(p => `<div class="vrow vlog"><span>${esc(p.standort || '?')} · ${esc(p.dienstleistung)}</span><span class="num">${chf(p.preis)}</span></div>`).join('')}${Tm && Tm.anzahl != null ? `<div class="vrow vlog"><span>Termine ${Tm.datum ? dstr(Tm.datum) : ''}</span><span class="num">${Tm.anzahl}${Tm.auslastung_prozent != null ? ' · ' + Tm.auslastung_prozent + ' %' : ''}</span></div>` : ''}<button class="vbtn" id="shok">Übernehmen</button></div>` : '<p class="vs">Nichts Passendes erkannt.</p>';
      const ok = o.querySelector('#shok'); if (ok) ok.onclick = async () => { for (const u of U) await rec.save('onlyhair', 'umsatz', { monat: u.monat, standort: u.standort, dienstleistung: u.dienstleistung, produkte: u.produkte });
        for (const p of Pr) { const st = STANDORTE.find(s => String(p.standort || '').toLowerCase().includes(s.toLowerCase().slice(0, 4))); if (!st) continue; const ex = preise.find(x => x.standort === st && x.dienstleistung.toLowerCase() === p.dienstleistung.toLowerCase()); await rec.save('onlyhair', 'preis', { standort: st, dienstleistung: p.dienstleistung, preis: p.preis }, ex && ex.id); }
        if (Tm && Tm.anzahl != null) await rec.save('onlyhair', 'termine', Tm);
        msg('Übernommen.'); onlyhair(); };
    });
    B().querySelector('#uadd').onclick = async e => { const d = readForm(e.target.parentElement); if (!d.monat) return msg('Monat fehlt.'); await rec.save('onlyhair', 'umsatz', d); msg('Gespeichert.'); onlyhair(); };
    B().querySelector('#ucsv').onchange = async e => { const f = e.target.files[0]; if (!f) return; const rows = parseCSV(await f.text()).map(r => ({ monat: String(pick(r, ['monat', 'month', 'datum']) || '').slice(0, 7), standort: STANDORTE.find(s => String(pick(r, ['standort', 'filiale', 'salon']) || '').toLowerCase().includes(s.toLowerCase().slice(0, 4))), dienstleistung: num(pick(r, ['dienstleistung', 'service'])) || 0, produkte: num(pick(r, ['produkt', 'product', 'verkauf'])) || 0 })).filter(r => r.monat && r.standort); for (const r of rows) await rec.save('onlyhair', 'umsatz', r); msg(rows.length + ' Monatswerte importiert.'); onlyhair(); };
    B().querySelector('#ojob').onclick = async e => { const d = readForm(e.target.parentElement), o = B().querySelector('#ojobo'); o.innerHTML = '<p class="vs">JARVIS schreibt …</p>';
      const t = await brain(`Schreibe ein ansprechendes, modernes Stelleninserat für Onlyhair (Coiffeur-Kette mit Salons in Köniz, Shoppyland Urtenen-Schönbühl, Münsingen und Thun; Website onlyhair.ch). Stelle: ${d.beruf}. Standort: ${d.standort}. Pensum: ${d.pensum}. Fixe Eckpunkte: Pensum 40–100 % möglich, fünf Wochen Ferien, Fixlohn plus Beteiligung am Dienstleistungsumsatz und am Produktverkauf. Erfinde KEINE Prozentsätze, Lohnzahlen, Teamgrössen oder Benefits, die hier nicht stehen. Schweizer Rechtschreibung (ss statt ß). Struktur: Titel, kurzer Einstieg, Ihre Aufgaben, Ihr Profil, Wir bieten, Bewerbung. Keine generischen Floskeln.`);
      o.innerHTML = `<div class="vitem"><p>${esc(t)}</p><button class="vbtn alt" id="ocopy">Kopieren</button></div>`; o.querySelector('#ocopy').onclick = async () => { try { await navigator.clipboard.writeText(t); msg('Kopiert.'); } catch (x) { msg('Bitte markieren und kopieren.'); } }; };
  }

  /* ---------- Werkzeuge für JARVIS ---------- */
  const T = window.APP && APP.tools;
  if (T) {
    T.jarvis_open_center = async ({ bereich }) => { open(bereich); return 'Geöffnet: ' + bereich; };
    T.jarvis_finance_summary = async () => { try { if (!VAULT.tok) return 'Nicht angemeldet – Face ID nötig.'; await finLoad(); const c = finCalc(fin); return JSON.stringify({ einnahmen_monat: c.ein, fixkosten_monat: c.fix, frei_monat: c.frei, offene_rechnungen_total: c.offenSumme, faellig_30_tage: c.bald.map(r => ({ name: r.name, betrag: r.betrag, faellig: r.faellig })), fixkosten: fin.fix.map(f => ({ name: f.name, anbieter: f.anbieter, chf_monat: Math.round(monat(f) * 100) / 100, vertrag_ende: f.vertrag_ende })), hinweis: fin.fix.length ? '' : 'Noch keine Fixkosten erfasst.' }); } catch (e) { return 'Fehler: ' + e.message; } };
    T.jarvis_vehicles = async () => { try { if (!VAULT.tok) return 'Nicht angemeldet – Face ID nötig.'; await carLoad(); return JSON.stringify(cars.map(c => ({ name: c.name, km: c.km, reifen: c.reifen, naechster_service: c.service_datum || c.service_km, mfk: c.mfk, warnungen: carWarn(c), letzte_eintraege: c.log.slice(-3) }))); } catch (e) { return 'Fehler: ' + e.message; } };
    T.jarvis_kurdistan = async ({ region }) => { const k = Object.keys(REG).find(k => k === String(region || '').toLowerCase() || REG[k].n.toLowerCase() === String(region || '').toLowerCase()) || 'basur'; kreg = k; open('kurdistan'); const d = await (await fetch(API + 'search?q=' + encodeURIComponent(REG[k].q))).json(); const cl = cluster((d.artikel || []).slice(0, 50)); return JSON.stringify({ region: REG[k].n, themen: cl.slice(0, 8).map(c => ({ schlagzeile: c.items[0].t, quellen: c.quellen.slice(0, 5), mehrfach_berichtet: c.quellen.length >= 2 })) }); };
  }
  window.HUB = { open, FILIALEN, offen };
  if (/[?&]zentrale=(\w+)/.test(location.search)) setTimeout(() => open(location.search.match(/zentrale=(\w+)/)[1]), 800);
})();
