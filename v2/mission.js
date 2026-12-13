/* JARVIS BLACK INTELLIGENCE · Mission Control
   Agentennetz, Missionen (Scheduler), Opportunity Radar, Archiv, Budget, Not-Aus.
   Jede Anzeige stammt aus der Datenbank – Linien und Pulse nur, wenn ein Agent wirklich arbeitet oder gearbeitet hat. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const chf = (n, d = 2) => (n == null ? '–' : Number(n).toLocaleString('de-CH', { minimumFractionDigits: d, maximumFractionDigits: d })) + ' CHF';
  const when = t => { if (!t) return '–'; const d = new Date(t), s = (Date.now() - d) / 1000; if (s > -60 && s < 60) return 'gerade eben'; if (s > 0 && s < 3600) return `vor ${Math.round(s / 60)} min`; if (s < 0 && s > -86400) return 'in ' + (s > -3600 ? Math.round(-s / 60) + ' min' : Math.round(-s / 3600) + ' h'); return d.toLocaleString('de-CH', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }); };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const css = document.createElement('style');
  css.textContent = `
#mc{position:fixed;inset:0;z-index:95;background:radial-gradient(120% 80% at 50% 0%,#0d1220 0%,#05070c 55%,#020305 100%);color:#e9e4d8;font-family:Inter,system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .45s ease;overflow:hidden}
#mc.on{opacity:1;pointer-events:auto}
#mc .mch{position:absolute;top:0;left:0;right:0;padding:calc(env(safe-area-inset-top) + 12px) 16px 10px;display:flex;align-items:flex-start;gap:10px;z-index:3;background:linear-gradient(#05070cee,#05070c00)}
#mc .mct{flex:1;min-width:0}
#mc .mct small{display:block;font-size:9.5px;letter-spacing:.32em;text-transform:uppercase;color:#b9a173}
#mc .mct b{display:block;font:400 25px/1.15 'Cormorant Garamond',serif;color:#f4ecda;letter-spacing:.02em}
#mc .mct em{display:block;font-style:normal;font-size:11px;color:#8d93a0;margin-top:3px}
#mc .mcx{width:42px;height:42px;border-radius:50%;border:1px solid #ffffff1f;background:#0b0e15cc;color:#ddd;font-size:15px;flex:none}
#mc .kill{height:42px;padding:0 14px;border-radius:21px;border:1px solid #c2563f66;background:linear-gradient(#2a1210,#170a09);color:#f0b2a4;font-size:11px;letter-spacing:.18em;flex:none}
#mc .kill.on{background:#c2563f;color:#fff;border-color:#e98a74;box-shadow:0 0 28px #c2563f88}
#mc .net{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top) + 70px);height:min(42vh,380px)}
#mc .net canvas{width:100%;height:100%;display:block}
#mc .bud{position:absolute;left:16px;right:16px;top:calc(env(safe-area-inset-top) + 70px + min(42vh,380px) - 6px);display:flex;gap:10px;align-items:center;font-size:11px;color:#9aa0ab}
#mc .bud i{flex:1;height:3px;border-radius:2px;background:#ffffff12;position:relative;overflow:hidden}
#mc .bud i b{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#8a7445,#e8d2a0);border-radius:2px}
#mc .pane{position:absolute;left:0;right:0;bottom:0;top:calc(env(safe-area-inset-top) + 70px + min(42vh,380px) + 20px);display:flex;flex-direction:column;border-top:1px solid #ffffff10;background:linear-gradient(#0a0d15f2,#05070cfa);border-radius:22px 22px 0 0}
#mc .tabs{display:flex;gap:4px;padding:10px 12px 6px;overflow-x:auto;flex:none}
#mc .tabs button{border:0;background:transparent;color:#8d93a0;font-size:12.5px;padding:8px 12px;border-radius:999px;white-space:nowrap}
#mc .tabs button.on{background:#e8d2a01a;color:#f2e3bd}
#mc .bd{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:6px 14px calc(env(safe-area-inset-bottom) + 24px)}
#mc .cd{border:1px solid #ffffff0f;background:linear-gradient(160deg,#121722,#0b0e15);border-radius:18px;padding:13px 14px;margin:9px 0;box-shadow:0 10px 30px #0006,inset 0 1px 0 #ffffff08}
#mc .cd h4{margin:0;font:500 14.5px/1.3 Inter,sans-serif;color:#f1ead9}
#mc .ag{display:inline-flex;align-items:center;gap:6px;font-size:9.5px;letter-spacing:.22em;text-transform:uppercase;color:#a99a7a}
#mc .ag i{width:7px;height:7px;border-radius:50%;display:inline-block}
#mc .mt{font-size:11.5px;color:#8d93a0;margin-top:4px;line-height:1.45}
#mc .rs{font-size:13px;color:#cfd3da;margin-top:8px;line-height:1.5;white-space:pre-wrap}
#mc .row{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}
#mc .b{border:1px solid #ffffff1a;background:#ffffff08;color:#e6dfcf;font-size:12px;padding:8px 12px;border-radius:12px}
#mc .b.g{border-color:#e8d2a055;color:#f1e1bb;background:#e8d2a014}
#mc .b.r{border-color:#c2563f55;color:#f0b2a4}
#mc .st{font-size:10px;letter-spacing:.14em;text-transform:uppercase;padding:3px 8px;border-radius:999px;border:1px solid #ffffff1a;color:#aab}
#mc .st.ok{color:#9fd2ae;border-color:#9fd2ae44}#mc .st.err{color:#f0a593;border-color:#f0a59344}#mc .st.run{color:#f1dca8;border-color:#f1dca855}#mc .st.off{color:#777;border-color:#ffffff12}
#mc input,#mc textarea,#mc select{width:100%;box-sizing:border-box;background:#0a0d14;border:1px solid #ffffff1a;border-radius:12px;color:#f0ead9;padding:10px 12px;font:300 14px Inter,sans-serif;margin-top:7px}
#mc textarea{min-height:78px;resize:vertical}
#mc .grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#mc .tpl{display:flex;gap:8px;overflow-x:auto;padding:4px 0 8px}
#mc .tpl button{flex:none;text-align:left;border:1px solid #ffffff12;background:#0e121b;color:#ddd;border-radius:14px;padding:10px 12px;font-size:12px;max-width:200px}
#mc .tpl button small{display:block;color:#a99a7a;font-size:9px;letter-spacing:.2em;text-transform:uppercase;margin-bottom:3px}
#mc .radar{position:relative;width:min(92vw,420px);aspect-ratio:1;margin:6px auto 4px}
#mc .radar canvas{width:100%;height:100%}
#mc .lbl{font-size:9.5px;letter-spacing:.16em;text-transform:uppercase;color:#9f8f6f}
#mc .src a{color:#c9b68a;text-decoration:none;font-size:12px}
#mc .hint{font-size:11.5px;color:#8d93a0;line-height:1.5}
#mc .key{font:13px ui-monospace,Menlo,monospace;word-break:break-all;background:#000;border:1px dashed #e8d2a055;border-radius:12px;padding:12px;color:#f4e3b8;margin-top:8px}
@media (min-width:900px){#mc .net{right:44%;height:calc(100vh - 140px)}#mc .bud{right:46%;top:auto;bottom:26px}#mc .pane{left:56%;top:calc(env(safe-area-inset-top) + 70px);border-radius:22px 0 0 0;border-left:1px solid #ffffff10}}
`;
  document.head.appendChild(css);

  const el = document.createElement('section'); el.id = 'mc';
  el.innerHTML = `<div class="mch"><div class="mct"><small>JARVIS · Missionen</small><b>Missionszentrale</b><em id="mcS">–</em></div>
      <button class="kill" id="mcK">NOT-AUS</button><button class="mcx" id="mcX" aria-label="Schliessen">✕</button></div>
    <div class="net"><canvas id="mcN"></canvas></div>
    <div class="bud"><span id="mcB1">Budget</span><i><b id="mcB"></b></i><span id="mcB2">–</span></div>
    <div class="pane"><div class="tabs"><button data-t="mis" class="on">Missionen</button><button data-t="rad">Chancen-Radar</button><button data-t="arc">Archiv</button><button data-t="agt">Agenten</button><button data-t="set">Takt & Budget</button></div><div class="bd" id="mcD"></div></div>`;
  document.body.appendChild(el);

  let D = null, tab = 'mis', sel = null, timer = null, raf = null;
  const call = (a, b) => window.VAULT.call(a, b || {});
  const say = t => window.APP && APP.toast ? APP.toast(t) : alert(t);

  async function load() {
    try { D = await call('mc'); paintHead(); render(); }
    catch (e) {
      if (e.code === 401 || /anmelden/i.test(e.message)) { $('#mcD').innerHTML = `<div class="cd"><h4>Zugriff gesperrt</h4><div class="mt">Mission Control ist nur für dich. Bitte mit Face ID anmelden.</div><div class="row"><button class="b g" id="mcL">Mit Face ID anmelden</button></div></div>`; $('#mcL').onclick = async () => { try { await VAULT.login(); load(); } catch (er) { say(er.message); } }; }
      else $('#mcD').innerHTML = `<div class="cd"><h4>Server nicht erreichbar</h4><div class="mt">${esc(e.message)}</div></div>`;
    }
  }
  function paintHead() {
    const act = D.missions.filter(m => m.status === 'aktiv').length, work = D.agents.filter(a => a.status === 'arbeitet').length;
    $('#mcS').textContent = D.notaus ? 'NOT-AUS aktiv – alle Hintergrundaufgaben gestoppt' : `${act} aktive Mission${act === 1 ? '' : 'en'} · ${work ? work + ' Agent arbeitet' : 'kein Agent arbeitet gerade'} · Takt ${D.takt_eingerichtet ? (D.letzter_takt ? when(D.letzter_takt) : 'wartet auf ersten Lauf') : 'nicht eingerichtet'}`;
    $('#mcK').classList.toggle('on', !!D.notaus); $('#mcK').textContent = D.notaus ? 'NOT-AUS AN' : 'NOT-AUS';
    const p = D.budget_chf ? Math.min(100, D.kosten_monat / D.budget_chf * 100) : 100;
    $('#mcB').style.width = p + '%'; $('#mcB1').textContent = 'Budget Monat'; $('#mcB2').textContent = `${chf(D.kosten_monat, 3)} / ${chf(D.budget_chf, 0)}`;
  }

  /* ---------- Agentennetz ---------- */
  const cv = $('#mcN'), cx = cv.getContext('2d'); let nodes = [], t0 = performance.now();
  function layout() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); cv.width = r.width * dpr; cv.height = r.height * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!D) return; const W = r.width, H = r.height, others = D.agents.filter(a => a.name !== 'PRIME');
    nodes = D.agents.map(a => a.name === 'PRIME' ? { a, x: W / 2, y: H / 2, z: 1, k: -1 } : { a, k: others.indexOf(a), n: others.length });
  }
  function draw(t) {
    if (!el.classList.contains('on')) { raf = null; return; }
    const r = cv.getBoundingClientRect(), W = r.width, H = r.height; cx.clearRect(0, 0, W, H);
    if (!D) { raf = requestAnimationFrame(draw); return; }
    const rot = reduce ? 0 : (t - t0) * 0.00004;          // langsame Drehung: rein dekorativ
    const RX = Math.min(W * .42, 300), RY = Math.min(H * .34, 150), C = [W / 2, H / 2];
    nodes.forEach(n => { if (n.k >= 0) { const ang = n.k / n.n * Math.PI * 2 + rot; n.x = C[0] + Math.cos(ang) * RX; n.y = C[1] + Math.sin(ang) * RY; n.z = .62 + .38 * (Math.sin(ang) + 1) / 2; } });
    // Ellipse
    cx.strokeStyle = '#e8d2a014'; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(C[0], C[1], RX, RY, 0, 0, Math.PI * 2); cx.stroke();
    const prime = nodes.find(n => n.k === -1); const now = Date.now();
    // Verbindungen nur für Agenten mit aktiven Missionen; Datenpuls nur bei Lauf in den letzten 10 min
    nodes.filter(n => n.k >= 0).sort((a, b) => a.z - b.z).forEach(n => {
      const a = n.a, hasMis = D.missions.some(m => m.agent === a.name && m.status === 'aktiv');
      if (hasMis) {
        const recent = a.status === 'arbeitet' || (a.zuletzt && now - new Date(a.zuletzt) < 600e3);
        const g = cx.createLinearGradient(prime.x, prime.y, n.x, n.y); g.addColorStop(0, '#e8d2a033'); g.addColorStop(1, a.farbe + (recent ? 'aa' : '44'));
        cx.strokeStyle = g; cx.lineWidth = recent ? 1.6 : 1; cx.beginPath(); cx.moveTo(prime.x, prime.y); cx.lineTo(n.x, n.y); cx.stroke();
        if (recent && !reduce) { const p = ((t / 1400) + n.k * .13) % 1; cx.fillStyle = a.farbe; cx.beginPath(); cx.arc(prime.x + (n.x - prime.x) * p, prime.y + (n.y - prime.y) * p, 2.2, 0, 7); cx.fill(); }
      }
    });
    const drawNode = n => {
      const a = n.a, R = (n.k === -1 ? 20 : 10 + Math.min(8, a.laeufe_monat * .6)) * (n.z || 1), off = a.status === 'nicht verbunden';
      const glow = cx.createRadialGradient(n.x, n.y, 0, n.x, n.y, R * 3.2); glow.addColorStop(0, a.farbe + (off ? '10' : a.status === 'ruht' ? '22' : '55')); glow.addColorStop(1, a.farbe + '00');
      cx.fillStyle = glow; cx.beginPath(); cx.arc(n.x, n.y, R * 3.2, 0, 7); cx.fill();
      const body = cx.createRadialGradient(n.x - R * .35, n.y - R * .4, R * .1, n.x, n.y, R); body.addColorStop(0, '#ffffff'); body.addColorStop(.25, a.farbe); body.addColorStop(1, '#0b0e15');
      cx.globalAlpha = off ? .35 : 1; cx.fillStyle = body; cx.beginPath(); cx.arc(n.x, n.y, R, 0, 7); cx.fill();
      cx.strokeStyle = '#ffffff30'; cx.lineWidth = .8; cx.stroke();
      if (a.status === 'arbeitet' && !reduce) { const p = (t / 900) % 1; cx.strokeStyle = a.farbe; cx.globalAlpha = 1 - p; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(n.x, n.y, R + p * 18, 0, 7); cx.stroke(); }
      cx.globalAlpha = off ? .45 : (.55 + .45 * (n.z || 1));
      cx.fillStyle = '#efe6d2'; cx.font = `500 ${n.k === -1 ? 11 : 9.5}px Inter, sans-serif`; cx.textAlign = 'center'; cx.fillText(a.name, n.x, n.y + R + 14);
      if (sel === a.name) { cx.strokeStyle = '#f4e3b8'; cx.globalAlpha = 1; cx.lineWidth = 1; cx.beginPath(); cx.arc(n.x, n.y, R + 6, 0, 7); cx.stroke(); }
      cx.globalAlpha = 1;
    };
    nodes.filter(n => n.k >= 0 && n.z < .8).forEach(drawNode); drawNode(prime); nodes.filter(n => n.k >= 0 && n.z >= .8).forEach(drawNode);
    raf = requestAnimationFrame(draw);
  }
  cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; const n = nodes.find(n => Math.hypot(n.x - x, n.y - y) < 26); if (n) { sel = n.a.name; tab = 'agt'; syncTabs(); render(); } });
  addEventListener('resize', () => el.classList.contains('on') && layout());

  /* ---------- Inhalte ---------- */
  const syncTabs = () => el.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { tab = b.dataset.t; if (tab !== 'agt') sel = null; syncTabs(); render(); });
  const agC = n => (D.agents.find(a => a.name === n) || {}).farbe || '#ccc';
  const stC = s => s === 'ok' ? 'ok' : s === 'fehler' ? 'err' : s === 'läuft' ? 'run' : 'off';

  function misCard(m) {
    const last = D.runs.find(r => r.mission === m.id);
    return `<div class="cd" data-id="${m.id}"><div class="ag"><i style="background:${agC(m.agent)}"></i>${m.agent} · ${esc(m.art === 'scan' ? 'Money Engine' : m.art === 'system' ? 'System' : 'Analyse')}</div>
      <h4 style="margin-top:6px">${esc(m.titel)}</h4>
      <div class="mt">${esc(m.takt)}${m.takt !== 'stündlich' && m.takt !== 'manuell' ? ' · ' + esc(m.zeit) : ''} · ${m.status === 'aktiv' ? 'nächster Lauf ' + when(m.naechste) : m.status} · ${m.laeufe} Läufe · ${chf(m.kosten, 3)}${m.fehler ? ` · <span style="color:#f0a593">Wiederholung ${m.fehler}/3</span>` : ''}</div>
      ${last ? `<div class="rs"><span class="st ${stC(last.status)}">${esc(last.status)}</span> ${esc((last.ergebnis || '').slice(0, 260))}</div>` : ''}
      <div class="row"><button class="b g" data-do="run">Jetzt ausführen</button><button class="b" data-do="${m.status === 'aktiv' ? 'pausiert' : 'aktiv'}">${m.status === 'aktiv' ? 'Pausieren' : 'Fortsetzen'}</button><button class="b r" data-do="beendet">Beenden</button></div></div>`;
  }

  function render() {
    const B = $('#mcD'); if (!D) return;
    if (tab === 'mis') {
      const used = new Set(D.missions.map(m => m.titel));
      B.innerHTML = `<div class="lbl" style="margin-top:6px">Vorlagen – ein Tipp genügt</div><div class="tpl">${D.vorlagen.filter(v => !used.has(v.titel)).map((v, i) => `<button data-v="${D.vorlagen.indexOf(v)}"><small>${v.agent} · ${esc(v.takt)}</small>${esc(v.titel)}</button>`).join('') || '<span class="hint">Alle Vorlagen sind aktiv.</span>'}</div>
        ${D.missions.length ? D.missions.map(misCard).join('') : '<div class="cd"><h4>Noch keine Missionen</h4><div class="mt">Tipp oben auf eine Vorlage oder erstelle eine eigene.</div></div>'}
        <div class="cd"><h4>Eigene Mission</h4>
          <div class="grid2"><select id="nA">${D.agents.filter(a => a.status !== 'nicht verbunden').map(a => `<option>${a.name}</option>`).join('')}</select><select id="nT"><option>täglich</option><option>stündlich</option><option>wöchentlich</option><option>manuell</option></select></div>
          <input id="nN" placeholder="Titel, z. B. Preise der Konkurrenz in Thun">
          <textarea id="nQ" placeholder="Auftrag: Was soll der Agent tun? Je genauer, desto besser."></textarea>
          <div class="grid2"><input id="nZ" type="time" value="07:00"><select id="nW"><option value="1">Montag</option><option value="2">Dienstag</option><option value="3">Mittwoch</option><option value="4">Donnerstag</option><option value="5">Freitag</option><option value="6">Samstag</option><option value="0">Sonntag</option></select></div>
          <div class="row"><button class="b g" id="nS">Mission starten</button></div><div class="hint" style="margin-top:8px">Agenten recherchieren und analysieren selbstständig. Käufe, Zahlungen, Nachrichten oder Veröffentlichungen führen sie nie aus.</div></div>`;
      B.querySelectorAll('[data-v]').forEach(b => b.onclick = async () => { b.disabled = true; try { await call('m-save', D.vorlagen[+b.dataset.v]); say('Mission aktiviert.'); load(); } catch (e) { say(e.message); b.disabled = false; } });
      B.querySelectorAll('.cd[data-id] [data-do]').forEach(b => b.onclick = async () => {
        const id = +b.closest('[data-id]').dataset.id, d0 = b.dataset.do;
        if (d0 === 'beendet' && !confirm('Mission beenden? Sie verschwindet aus der Liste, das Archiv bleibt.')) return;
        b.disabled = true; const old = b.textContent; if (d0 === 'run') b.textContent = 'Agent arbeitet …';
        try { if (d0 === 'run') { const r = await call('m-run', { id }); say(r.ok ? 'Fertig.' : 'Fehler: ' + r.fehler); } else await call('m-state', { id, status: d0 }); } catch (e) { say(e.message); }
        b.textContent = old; load();
      });
      $('#nS').onclick = async () => { try { await call('m-save', { agent: $('#nA').value, takt: $('#nT').value, titel: $('#nN').value, auftrag: $('#nQ').value, zeit: $('#nZ').value, wochentag: +$('#nW').value }); say('Mission gestartet.'); load(); } catch (e) { say(e.message); } };
    }
    if (tab === 'rad') {
      B.innerHTML = `<div class="radar"><canvas id="rdC"></canvas></div><div class="hint" style="text-align:center">Jeder Punkt ist eine gespeicherte Möglichkeit mit Quellen. Näher an der Mitte = besser bewertet.</div><div id="rdL">${D.opps.length ? '' : '<div class="cd"><h4>Chancen-Radar leer</h4><div class="mt">Aktiviere die Mission „Geschäftsmöglichkeiten Schweiz“ (MIDAS). Nur belegte Funde erscheinen hier.</div></div>'}</div>`;
      radar(); oppList(D.opps.slice(0, 12));
    }
    if (tab === 'arc') {
      B.innerHTML = `<input id="arQ" placeholder="Archiv durchsuchen: Agent, Mission, Inhalt …"><div id="arL"></div>`;
      const show = l => { $('#arL').innerHTML = l.map(r => `<div class="cd"><div class="ag"><i style="background:${agC(r.agent)}"></i>${r.agent} · ${when(r.start)}</div><h4 style="margin-top:5px">${esc(r.titel || 'Mission')} <span class="st ${stC(r.status)}">${esc(r.status)}</span></h4><div class="rs">${esc(r.ergebnis || '')}</div><div class="mt">${r.tokens ? r.tokens + ' Tokens · ' : ''}${chf(r.kosten, 4)}${r.ende ? ' · Dauer ' + Math.max(1, Math.round((new Date(r.ende) - new Date(r.start)) / 1000)) + ' s' : ''}</div>${Array.isArray(r.quellen) && r.quellen.some(x => x.url) ? `<div class="src" style="margin-top:6px">${r.quellen.filter(x => x.url).slice(0, 5).map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">↗ ${esc(x.quelle || '')}: ${esc((x.titel || '').slice(0, 70))}</a>`).join('<br>')}</div>` : ''}</div>`).join('') || '<div class="hint">Noch keine Läufe.</div>'; };
      show(D.runs);
      let tq; $('#arQ').oninput = e => { clearTimeout(tq); tq = setTimeout(async () => { try { show((await call('runs', { suche: e.target.value })).laeufe); } catch (er) {} }, 350); };
    }
    if (tab === 'agt') {
      const L = sel ? D.agents.filter(a => a.name === sel) : D.agents;
      B.innerHTML = (sel ? `<button class="b" id="agAll" style="margin:6px 0">← alle Agenten</button>` : '') + L.map(a => `<div class="cd"><div class="ag"><i style="background:${a.farbe}"></i>${a.name}</div><h4 style="margin-top:5px">${esc(a.rolle)}</h4>
        <div class="mt"><span class="st ${a.status === 'arbeitet' ? 'run' : a.status === 'nicht verbunden' ? 'off' : a.status === 'bereit' ? 'ok' : ''}">${esc(a.status)}</span> · ${a.missionen} Mission${a.missionen === 1 ? '' : 'en'} · ${a.laeufe_monat} Läufe diesen Monat · ${chf(a.kosten_monat, 3)} von ${a.budget ? chf(a.budget, 0) : 'ohne KI-Kosten'}${a.hinweis ? '<br>' + esc(a.hinweis) : ''}</div>
        ${sel ? D.missions.filter(m => m.agent === a.name).map(misCard).join('') + D.runs.filter(r => r.agent === a.name).slice(0, 6).map(r => `<div class="rs"><span class="st ${stC(r.status)}">${esc(r.status)}</span> ${when(r.start)} – ${esc((r.ergebnis || '').slice(0, 200))}</div>`).join('') : ''}</div>`).join('');
      if (sel) $('#agAll').onclick = () => { sel = null; render(); };
      B.querySelectorAll('.cd[data-id] [data-do]').forEach(b => b.onclick = async () => { const id = +b.closest('[data-id]').dataset.id, d0 = b.dataset.do; b.disabled = true; try { if (d0 === 'run') await call('m-run', { id }); else await call('m-state', { id, status: d0 }); } catch (e) { say(e.message); } load(); });
    }
    if (tab === 'set') {
      B.innerHTML = `<div class="cd"><h4>24/7-Takt</h4><div class="mt">${D.takt_eingerichtet ? (D.letzter_takt ? 'Läuft · letzter Takt ' + when(D.letzter_takt) : 'Schlüssel erstellt – wartet auf den ersten Takt von GitHub (bis 15 min).') : 'Noch nicht eingerichtet. Ohne Takt laufen Missionen nur 2× täglich (06:00 / 20:00) oder per „Jetzt ausführen“.'}</div>
          <div class="hint" style="margin-top:8px">GitHub weckt JARVIS alle 15 Minuten – auch wenn dein iPhone gesperrt ist. Dafür braucht GitHub einen geheimen Takt-Schlüssel.</div>
          <div class="row"><button class="b g" id="tkC">${D.takt_eingerichtet ? 'Neuen Takt-Schlüssel erstellen' : 'Takt-Schlüssel erstellen'}</button></div><div id="tkO"></div></div>
        <div class="cd"><h4>Monatsbudget</h4><div class="mt">Bisher diesen Monat: ${chf(D.kosten_monat, 4)}. ${esc(D.kosten_hinweis)}</div>
          <div class="grid2"><input id="bdV" type="number" min="0" max="500" step="1" value="${D.budget_chf}"><button class="b g" id="bdS" style="margin-top:7px">Speichern</button></div>
          <div class="hint" style="margin-top:6px">Ist das Budget erreicht, pausieren alle kostenpflichtigen Hintergrundaufgaben automatisch. SENTINEL (Systemprüfung) kostet nichts und läuft weiter.</div></div>
        <div class="cd"><h4>Not-Aus</h4><div class="mt">Stoppt sofort alle Hintergrundaufgaben und laufende Agenten. Missionen bleiben gespeichert.</div></div>`;
      $('#tkC').onclick = async () => {
        if (D.takt_eingerichtet && !confirm('Der alte Schlüssel wird ungültig. Weiter?')) return;
        try { const r = await call('tick-key'); $('#tkO').innerHTML = `<div class="key" id="tkK">${esc(r.schluessel)}</div><div class="row"><button class="b g" id="tkCp">Kopieren</button><a class="b" href="https://github.com/azzyno/jarvis/settings/secrets/actions/new" target="_blank" rel="noopener">GitHub öffnen ↗</a></div>
          <div class="hint" style="margin-top:8px">1. Kopieren · 2. „GitHub öffnen“ · 3. Name: <b>JARVIS_TICK</b> · 4. Secret: einsetzen · 5. „Add secret“. Der Schlüssel wird nur jetzt angezeigt.</div>`;
          $('#tkCp').onclick = async () => { try { await navigator.clipboard.writeText(r.schluessel); say('Kopiert.'); } catch (e) { say('Bitte lange drücken und kopieren.'); } };
          D.takt_eingerichtet = true; } catch (e) { say(e.message); }
      };
      $('#bdS').onclick = async () => { try { await call('budget', { chf: +$('#bdV').value }); say('Budget gespeichert.'); load(); } catch (e) { say(e.message); } };
    }
  }

  function radar() {
    const c = $('#rdC'); if (!c) return; const r = c.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); c.width = r.width * dpr; c.height = r.height * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr);
    const W = r.width, C = W / 2, R = W / 2 - 14;
    for (let i = 1; i <= 4; i++) { x.strokeStyle = `rgba(232,210,160,${.05 + i * .02})`; x.beginPath(); x.arc(C, C, R * i / 4, 0, 7); x.stroke(); }
    x.strokeStyle = 'rgba(232,210,160,.07)'; [0, 1, 2, 3, 4, 5].forEach(k => { const a = k / 6 * Math.PI * 2; x.beginPath(); x.moveTo(C, C); x.lineTo(C + Math.cos(a) * R, C + Math.sin(a) * R); x.stroke(); });
    const ARTEN = ['Dienstleistung', 'Produkt', 'Software', 'Lokal', 'Affiliate', 'Kunden'];
    x.font = '9px Inter'; x.fillStyle = 'rgba(232,210,160,.45)'; x.textAlign = 'center'; ARTEN.forEach((t, k) => { const a = (k + .5) / 6 * Math.PI * 2; x.fillText(t.toUpperCase(), C + Math.cos(a) * (R - 6), C + Math.sin(a) * (R - 6)); });
    D._pts = D.opps.map((o, i) => { const k = Math.max(0, ARTEN.indexOf(o.art)); const a = (k + .2 + ((i * 37) % 60) / 100) / 6 * Math.PI * 2; const d = R * (1 - o.score / 100) * .95 + 10; return { o, x: C + Math.cos(a) * d, y: C + Math.sin(a) * d }; });
    D._pts.forEach(p => { const col = p.o.status === 'gemerkt' ? '#9fd2ae' : p.o.status === 'in Arbeit' ? '#9fb4d8' : '#e8d2a0'; const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16); g.addColorStop(0, col + 'aa'); g.addColorStop(1, col + '00'); x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, 16, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(p.x, p.y, 4, 0, 7); x.fill(); });
    c.onclick = e => { const b = c.getBoundingClientRect(); const p = D._pts.find(p => Math.hypot(p.x - (e.clientX - b.left), p.y - (e.clientY - b.top)) < 18); if (p) oppList([p.o], true); };
  }
  function oppList(L, one) {
    const box = $('#rdL'); if (!box || !L.length) return;
    box.innerHTML = (one ? '<button class="b" id="rdAll" style="margin:6px 0">← alle</button>' : '') + L.map(o => `<div class="cd" data-o="${o.id}"><div class="ag"><i style="background:#d9b45a"></i>${esc(o.agent)} · ${esc(o.art)} · Bewertung ${o.score}/100</div><h4 style="margin-top:5px">${esc(o.titel)}</h4>
      <div class="rs">${esc(o.beschreibung || '')}</div>
      <div class="mt">Investition ${esc(o.investition_chf || '–')} CHF · Aufwand ${esc(o.zeitaufwand || '–')} · Konkurrenz ${esc(o.konkurrenz || '–')} · Risiko ${esc(o.risiko || '–')}<br>Recht: ${esc(o.recht || '–')}<br><b style="font-weight:500;color:#e8d2a0">Prognose</b> (keine Garantie): ${esc(o.umsatz_prognose_chf_monat || '–')} CHF/Monat<br>Erster Schritt: ${esc(o.erster_schritt || '–')}</div>
      <div class="src" style="margin-top:7px">${(o.belege || []).map(b => `<a href="${esc(b.url || '#')}" target="_blank" rel="noopener">↗ ${esc(b.quelle || '')}: ${esc((b.titel || '').slice(0, 80))}</a>`).join('<br>')}</div>
      <div class="row"><button class="b g" data-s="gemerkt">Merken</button><button class="b" data-s="in Arbeit">In Arbeit</button><button class="b r" data-s="verworfen">Verwerfen</button></div></div>`).join('');
    if (one) $('#rdAll').onclick = () => render();
    box.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => { try { await call('opp-state', { id: +b.closest('[data-o]').dataset.o, status: b.dataset.s }); say('Gespeichert.'); load(); } catch (e) { say(e.message); } });
  }

  $('#mcK').onclick = async () => {
    const on = !(D && D.notaus);
    if (on && !confirm('NOT-AUS: alle Hintergrundaufgaben und laufenden Agenten sofort stoppen?')) return;
    try { await call('notaus', { an: on }); say(on ? 'Not-Aus aktiv. Alles gestoppt.' : 'Not-Aus aufgehoben.'); load(); } catch (e) { say(e.message); }
  };

  function open(t, agent) {
    if (t) { tab = t; syncTabs(); }
    sel = agent || (t === 'agt' ? sel : null);
    el.classList.add('on'); document.body.classList.add('inmc');
    load().then(layout); layout(); if (!raf) raf = requestAnimationFrame(draw);
    clearInterval(timer); timer = setInterval(() => !document.hidden && load(), 30000);
  }
  function close() { el.classList.remove('on'); document.body.classList.remove('inmc'); clearInterval(timer); }
  $('#mcX').onclick = close;
  window.MC = { open, close };
  if (window.APP && APP.tools) APP.tools.jarvis_mission_control = async ({ bereich } = {}) => { open(bereich === 'radar' ? 'rad' : bereich === 'archiv' ? 'arc' : 'mis'); return 'Mission Control geöffnet.'; };
  const p = new URLSearchParams(location.search);
  if (p.has('mission') || p.has('mc')) setTimeout(() => open(), 600);
})();
