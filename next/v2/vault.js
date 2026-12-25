/* JARVIS OMEGA · Tresor: Anmeldung, verschlüsseltes Gedächtnis, Verbindungen, Protokoll */
(() => {
  const OS = (location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/os' : new URL('/api/os', location.origin).href);
  const SK = 'jv-tok';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let tok = null, kats = [], tab = 'mem', filt = '';
  try { tok = localStorage.getItem(SK); } catch (e) {}
  const setTok = t => { tok = t; try { t ? localStorage.setItem(SK, t) : localStorage.removeItem(SK); } catch (e) {} };
  const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
  async function post(a, body, auth) {
    const r = await fetch(`${OS}?a=${a}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(auth && tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body || {}) });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || 'Fehler ' + r.status), { code: r.status, d }); return d;
  }
  async function passkeyRegister() {
    let setup=''; let o; try{o=await post('reg-start',{},true);}catch(e){if(!e.d?.setup_required)throw e;setup=window.prompt('Einrichtungsschlüssel aus der Server-Konfiguration eingeben:')||'';if(!setup)throw Error('Einrichtung abgebrochen');o=await post('reg-start',{setup},true);}
    const c = await navigator.credentials.create({ publicKey: { ...o, challenge: unb64u(o.challenge), user: { ...o.user, id: unb64u(o.user.id) }, excludeCredentials: o.excludeCredentials.map(x => ({ ...x, id: unb64u(x.id) })) } });
    const geraet = /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Mac/.test(navigator.userAgent) ? 'Mac' : /Windows/.test(navigator.userAgent) ? 'Windows' : 'Gerät';
    const d = await post('reg-finish', { clientDataJSON: b64u(c.response.clientDataJSON), attestationObject: b64u(c.response.attestationObject), geraet, setup }, true);
    setTok(d.token); eigner = true; setTimeout(() => paintBtn && paintBtn(), 0);
  }
  async function passkeyLogin() {
    const o = await post('login-start');
    const c = await navigator.credentials.get({ publicKey: { ...o, challenge: unb64u(o.challenge), allowCredentials: o.allowCredentials.map(x => ({ ...x, id: unb64u(x.id) })) } });
    const d = await post('login-finish', { id: b64u(c.rawId), clientDataJSON: b64u(c.response.clientDataJSON), authenticatorData: b64u(c.response.authenticatorData), signature: b64u(c.response.signature) });
    setTok(d.token);
  }
  async function call(a, body, q = '') {
    if (!tok) throw Object.assign(new Error('Bitte anmelden.'), { code: 401 });
    const r = await fetch(`${OS}?a=${a}${q}`, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + tok, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) setTok(null);
    if (!r.ok && r.status !== 409) throw Object.assign(new Error(d.error || 'Fehler ' + r.status), { code: r.status });
    return Object.assign(d, { _status: r.status });
  }

  /* ---------- Oberfläche ---------- */
  const el = document.createElement('div'); el.id = 'vault';
  el.innerHTML = `<div class="vx"><button class="vclose" aria-label="Schliessen">✕</button><div class="vk">Mond · Privater Tresor</div><h2>Gedächtnis</h2>
    <div class="vtabs"><button data-t="brief">Briefing</button><button data-t="mem" class="on">Gedächtnis</button><button data-t="con">Verbindungen</button><button data-t="log">Protokoll</button></div><div id="vbody"></div><div id="vmsg"></div></div>`;
  document.body.appendChild(el);
  const body = () => el.querySelector('#vbody');
  const msg = t => { const m = el.querySelector('#vmsg'); m.textContent = t || ''; if (t) setTimeout(() => { if (m.textContent === t) m.textContent = ''; }, 6000); };
  el.querySelector('.vclose').onclick = close;
  el.querySelectorAll('.vtabs button').forEach(b => b.onclick = () => { tab = b.dataset.t; el.querySelectorAll('.vtabs button').forEach(x => x.classList.toggle('on', x === b)); render(); });
  function open(t) {
    if (typeof t === 'string' && ['brief', 'mem', 'con', 'log'].includes(t)) { tab = t; el.querySelectorAll('.vtabs button').forEach(x => x.classList.toggle('on', x.dataset.t === t)); } el.classList.add('on'); render(); }
  function close() { el.classList.remove('on'); }

  async function render() {
    const B = body(); B.innerHTML = '<p class="vs">Lade …</p>';
    let h; try { h = await (await fetch(OS + '?a=health&t=' + Date.now())).json(); } catch (e) { B.innerHTML = '<p class="vs">Server nicht erreichbar.</p>'; return; }
    if (!(h.datenbank && h.tabellen && h.vault)) {
      B.innerHTML = `<p>Der Tresor braucht noch eine Datenbank.</p><div class="vbadge" style="--c:#e7cb92">VERBINDUNG ERFORDERLICH</div>${h.fehler ? `<p class="vs">Fehler: ${esc(h.fehler)}</p>` : ''}<a class="vbtn" href="setup.html">Einrichtung (1 Schritt) →</a>`;
      return;
    }
    if (!tok) return loginView(h.eigner);
    try {
      if (tab === 'mem') return await memView();
      if (tab === 'con') return await conView();
      if (tab === 'brief') return await briefView();
      if (tab === 'log') return await logView();
    } catch (e) { if (e.code === 401) return loginView(true); B.innerHTML = `<p class="vs">${esc(e.message)}</p>`; }
  }

  function loginView(eigner) {
    const B = body();
    if (!window.PublicKeyCredential) { B.innerHTML = '<p>Dieser Browser kann keine Passkeys. Bitte Safari auf dem iPhone verwenden.</p>'; return; }
    B.innerHTML = eigner
      ? `<p>Nur Sie haben Zugang – mit Face ID.</p><button class="vbtn" id="vpk">Mit Face ID anmelden</button>`
      : `<p>Richten Sie jetzt Ihren persönlichen Zugang ein. Ab dann öffnet nur <b>Ihr Face ID</b> diesen Tresor – kein Passwort, nichts zu merken.</p><button class="vbtn" id="vpk">Face ID einrichten</button><p class="vs">Der Schlüssel liegt sicher in Ihrem iCloud-Schlüsselbund und funktioniert dadurch auch auf Ihrem Mac.</p>`;
    B.querySelector('#vpk').onclick = async () => {
      try { if (eigner) await passkeyLogin(); else await passkeyRegister(); msg(eigner ? 'Willkommen zurück, Boss.' : 'Eingerichtet. Willkommen, Boss.'); render(); }
      catch (e) { msg(e.name === 'NotAllowedError' ? 'Abgebrochen.' : (e.message || 'Fehlgeschlagen.')); }
    };
  }

  async function memView() {
    const me = await call('me'); kats = me.kategorien;
    const B = body();
    B.innerHTML = `<div class="vrow"><span class="vs">Angemeldet mit Face ID · ${me.geraete.map(g => esc(g.geraet || 'Gerät')).join(', ')}</span><button class="vlink" id="vout">Abmelden</button></div>
      <div class="vbadge" style="--c:#5fcf8f">LIVE · VERSCHLÜSSELT</div>
      <details class="vadd"><summary>+ Neuer Eintrag</summary>
        <select id="vkat">${kats.map(k => `<option>${k}</option>`).join('')}</select>
        <input id="vth" placeholder="Thema, z. B. „Wohnort“ oder „Audi S3 Service“">
        <textarea id="vin" rows="3" placeholder="Was soll JARVIS wissen?"></textarea>
        <button class="vbtn" id="vsave">Speichern</button></details>
      <details class="vadd"><summary>↥ Import (Notizen, exportierte KI-Erinnerungen)</summary>
        <p class="vs">Text einfügen – jeder Absatz wird ein Eintrag. Oder eine JARVIS-Export-Datei (JSON).</p>
        <select id="vikat">${kats.map(k => `<option>${k}</option>`).join('')}</select>
        <textarea id="vimp" rows="5" placeholder="Hier einfügen …"></textarea><input type="file" id="vfile" accept=".txt,.md,.json">
        <button class="vbtn" id="vimpb">Importieren</button></details>
      <div class="vrow"><input id="vq" placeholder="Suchen …" value="${esc(filt)}"><select id="vfk"><option value="">Alle</option>${kats.map(k => `<option>${k}</option>`).join('')}</select></div>
      <div id="vlist"><p class="vs">Lade …</p></div>
      <button class="vbtn alt" id="vexp">Alles exportieren (JSON)</button><button class="vbtn alt" id="vdev">Weiteres Gerät hinzufügen (Passkey)</button>`;
    B.querySelector('#vdev').onclick = async () => { try { await passkeyRegister(); msg('Gerät hinzugefügt.'); render(); } catch (e) { msg(e.name === 'NotAllowedError' ? 'Abgebrochen.' : e.message); } };
    B.querySelector('#vout').onclick = async () => { try { await call('logout', {}); } catch (e) {} setTok(null); render(); };
    const list = async () => {
      const q = B.querySelector('#vq').value.trim(), k = B.querySelector('#vfk').value; filt = q;
      const d = await call('list', null, (q ? '&q=' + encodeURIComponent(q) : '') + (k ? '&kat=' + encodeURIComponent(k) : ''));
      B.querySelector('#vlist').innerHTML = d.eintraege.length ? d.eintraege.map(m => `<div class="vitem"><div class="vih"><span class="vcat">${esc(m.kategorie)}</span><span class="vs">${new Date(m.aktualisiert).toLocaleDateString('de-CH')} · ${esc(m.quelle)}</span></div><b>${esc(m.thema)}</b><p>${esc(m.inhalt)}</p><div class="vact"><button data-inv="${m.id}">als ungültig markieren</button><button data-del="${m.id}">löschen</button></div></div>`).join('') : '<p class="vs">Noch keine Einträge.</p>';
      B.querySelectorAll('[data-inv]').forEach(b => b.onclick = async () => { await call('invalidate', { id: b.dataset.inv }); msg('Als ungültig markiert.'); list(); });
      B.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Diesen Eintrag endgültig löschen? Das kann nicht rückgängig gemacht werden.')) return; await call('delete', { id: b.dataset.del, bestaetigt: true }); msg('Gelöscht.'); list(); });
    };
    let qt; B.querySelector('#vq').oninput = () => { clearTimeout(qt); qt = setTimeout(list, 350); }; B.querySelector('#vfk').onchange = list;
    B.querySelector('#vsave').onclick = async () => {
      const e = { kategorie: B.querySelector('#vkat').value, thema: B.querySelector('#vth').value.trim(), inhalt: B.querySelector('#vin').value.trim(), quelle: 'manuell' };
      const d = await save(e); if (d) { B.querySelector('#vth').value = B.querySelector('#vin').value = ''; list(); }
    };
    B.querySelector('#vfile').onchange = async ev => { const f = ev.target.files[0]; if (f) B.querySelector('#vimp').value = await f.text(); };
    B.querySelector('#vimpb').onclick = async () => {
      const t = B.querySelector('#vimp').value.trim(); if (!t) return;
      let items; try { const j = JSON.parse(t); items = (j.eintraege || j).map(x => ({ kategorie: x.kategorie, thema: x.thema || String(x.inhalt || x.text || x.content || '').slice(0, 60), inhalt: x.inhalt || x.text || x.content })); }
      catch (e) { const k = B.querySelector('#vikat').value; items = t.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => ({ kategorie: k, thema: p.split('\n')[0].slice(0, 80), inhalt: p })); }
      const d = await call('import', { eintraege: items, quelle: 'Import ' + new Date().toLocaleDateString('de-CH') }); msg(d.importiert + ' Einträge importiert.'); B.querySelector('#vimp').value = ''; list();
    };
    B.querySelector('#vexp').onclick = async () => { const d = await call('export'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); a.download = 'jarvis-gedaechtnis-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); };
    list();
  }
  async function save(e, ersetzen) {
    const d = await call('save', Object.assign({}, e, ersetzen ? { ersetzen: true } : {}));
    if (d._status === 409) {
      const ok = confirm(`Widerspruch erkannt.\n\nBisher: ${d.bisher.inhalt}\nNeu: ${e.inhalt}\n\nAlten Eintrag als veraltet markieren und den neuen übernehmen?`);
      return ok ? save(e, true) : null;
    }
    msg(d.unveraendert ? 'War schon so gespeichert.' : d.ersetzt ? 'Gespeichert – alter Eintrag als veraltet markiert.' : 'Gespeichert.'); return d;
  }
  const STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  async function briefView() {
    const d = await call('briefing'); const B = body();
    const last = d.briefings[0];
    const pushState = !('serviceWorker' in navigator && 'PushManager' in window) ? (STANDALONE ? 'nein' : 'homescreen') : Notification.permission;
    B.innerHTML = `<div class="vbadge" style="--c:#5fcf8f">ZEITPLAN · IM LIVE CENTER EINSTELLBAR</div>
      ${last ? `<div class="vitem"><div class="vih"><span class="vcat">${last.art === 'abend' ? 'Abend-Briefing' : 'Morgen-Briefing'}</span><span class="vs">${new Date(last.erstellt).toLocaleString('de-CH', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span></div><p>${esc(last.text)}</p>
        <p class="vs">Quellen: ${(last.quellen || []).map(x => `${esc(x.n)} (${esc(x.q)}${x.t && x.t.length > 5 ? ', ' + new Date(x.t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }) : ''})`).join(' · ')}</p>
        <button class="vbtn alt" id="vread">▶ Vorlesen</button></div>` : '<p class="vs">Noch kein Briefing – Zeitplan im Live Center konfigurieren oder jetzt erstellen.</p>'}
      <div class="vrow"><button class="vbtn alt" id="vbm">Morgen-Briefing jetzt</button><button class="vbtn alt" id="vba">Abend-Briefing jetzt</button></div>
      <div class="vitem"><b>Mitteilungen aufs iPhone</b>
        ${pushState === 'homescreen' ? `<p class="vs">Apple erlaubt Mitteilungen nur, wenn JARVIS auf dem Home-Bildschirm liegt: unten in Safari auf <b>Teilen ⬆︎</b> → <b>Zum Home-Bildschirm</b> → <b>Hinzufügen</b>. Dann JARVIS dort öffnen, Tresor → Briefing → Mitteilungen aktivieren.</p>`
        : pushState === 'granted' ? `<p class="vs">Aktiviert. Sie bekommen das Briefing morgens und abends als Mitteilung.</p><button class="vbtn alt" id="vpush">Erneut verbinden</button><button class="vbtn alt" id="vptest">Test-Mitteilung senden</button>`
        : pushState === 'denied' ? `<p class="vs">Mitteilungen sind abgelehnt. iPhone-Einstellungen → Mitteilungen → JARVIS → erlauben.</p>`
        : `<button class="vbtn" id="vpush">Mitteilungen aktivieren</button>`}</div>
      ${d.briefings.slice(1).map(b => `<details class="vadd"><summary>${b.art === 'abend' ? 'Abend' : 'Morgen'} · ${new Date(b.erstellt).toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric', month: 'short' })}</summary><p>${esc(b.text)}</p></details>`).join('')}`;
    const gen = async art => { msg('Ich sammle die Daten, Boss …'); try { const r = await call('briefing', { art }); msg('Fertig.'); briefView(); if (window.VOICE) VOICE.say(r.text); } catch (e) { msg(e.message); } };
    B.querySelector('#vbm').onclick = () => gen('morgen'); B.querySelector('#vba').onclick = () => gen('abend');
    const rd = B.querySelector('#vread'); if (rd) rd.onclick = () => window.VOICE && VOICE.say(last.text);
    const pb = B.querySelector('#vpush'); if (pb) pb.onclick = enablePush;
    const pt = B.querySelector('#vptest'); if (pt) pt.onclick = async () => { const r = await call('push-test', {}); msg(r.gesendet ? 'Mitteilung gesendet.' : 'Kein Gerät erreicht.'); };
  }
  async function enablePush() {
    try {
      const perm = await Notification.requestPermission(); if (perm !== 'granted') { msg('Nicht erlaubt.'); return briefView(); }
      const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
      const { key } = await (await fetch(OS + '?a=push-key')).json();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(key) });
      await call('push-sub', { sub: sub.toJSON(), geraet: /iPhone/.test(navigator.userAgent) ? 'iPhone' : 'Gerät' });
      msg('Mitteilungen aktiviert.'); briefView();
    } catch (e) { msg('Fehlgeschlagen: ' + e.message); }
  }
  async function conView() {
    const d = await call('connectors'); const B = body();
    B.innerHTML = `<div class="vitem"><b>„Hey Siri, JARVIS“ – ganz ohne Knacken</b>
      <p class="vs">Apple hört zu und spricht, JARVIS denkt. Einmal einrichten (ca. 5 Min.):</p>
      <button class="vbtn" id="vsiri">Siri-Schlüssel erstellen</button><div id="vsirio"></div></div>` + `<p class="vs">Echt geprüft – keine Schein-Verbindungen. Schlüssel liegen nur in Vercel; widerrufen = Variable dort löschen.</p>` + d.verbindungen.map(c => `<div class="vitem"><div class="vih"><b>${esc(c.name)}</b><span class="vbadge" style="--c:${c.status === 'verbunden' ? '#5fcf8f' : '#e7cb92'}">${c.status === 'verbunden' ? 'VERBUNDEN' : 'NICHT VERBUNDEN'}</span></div><p class="vs">${esc(c.bereich)} · ${esc(c.art)} · Rechte: ${esc(c.rechte)}${c.hinweis ? ' · ' + esc(c.hinweis) : ''}</p></div>`).join('');
    B.querySelector('#vsiri').onclick = async () => {
      if (!confirm('Neuen Siri-Schlüssel erstellen? Ältere Kurzbefehle funktionieren dann nicht mehr.')) return;
      const r = await call('siri-key', { ersetzen: true }); const o = B.querySelector('#vsirio');
      o.innerHTML = `<p class="vs">1. Schlüssel kopieren (nur in den Kurzbefehl einfügen, nirgends sonst):</p><div class="vbadge" style="--c:#e7cb92;word-break:break-all;letter-spacing:0;font-size:12px">${esc(r.schluessel)}</div><button class="vbtn alt" id="vsc">Kopieren</button>
        <ol class="vs" style="padding-left:18px;line-height:1.6">
        <li>App <b>Kurzbefehle</b> öffnen → <b>+</b> → Name: <b>JARVIS</b></li>
        <li>Aktion <b>„Text diktieren“</b> (Sprache: Deutsch (Schweiz), Zuhören beenden: Nach Pause)</li>
        <li>Aktion <b>„Inhalte von URL abrufen“</b>: URL <code>${esc(OS + '?a=siri')}</code> · Methode <b>POST</b> · Header <b>Authorization</b> = <b>Bearer </b>+ Ihr Schlüssel · Anfragetext <b>JSON</b>: Feld <b>text</b> = „Diktierter Text“</li>
        <li>Aktion <b>„Wörterbuchwert abrufen“</b>: Schlüssel <b>antwort</b></li>
        <li>Aktion <b>„Text sprechen“</b> (Wörterbuchwert) – Stimme z. B. Deutsch (Schweiz)</li>
        <li>Fertig. Sagen Sie: <b>„Hey Siri, JARVIS“</b></li></ol>
        <button class="vbtn alt" id="vsrev">Siri-Zugang widerrufen</button>`;
      o.querySelector('#vsc').onclick = async () => { try { await navigator.clipboard.writeText(r.schluessel); msg('Kopiert.'); } catch (e) { msg('Bitte lange tippen und kopieren.'); } };
      o.querySelector('#vsrev').onclick = async () => { if (!confirm('Siri-Zugang widerrufen?')) return; await call('siri-revoke', {}); o.innerHTML = '<p class="vs">Widerrufen.</p>'; };
    };
  }
  async function logView() {
    const d = await call('audit'); const B = body();
    B.innerHTML = `<p class="vs">Die letzten 50 Zugriffe auf Ihren Tresor.</p>` + (d.eintraege.map(x => `<div class="vrow vlog"><span>${new Date(x.zeit).toLocaleString('de-CH')}</span><span>${esc(x.aktion)}</span><span class="vs">${esc(x.detail || '')}</span></div>`).join('') || '<p class="vs">Noch keine Einträge.</p>');
  }

  /* ---------- Werkzeuge für die Stimme ---------- */
  const T = window.APP && APP.tools;
  if (T) {
    T.jarvis_memory_search = async ({ frage }) => { try { const d = await call('list', null, '&q=' + encodeURIComponent(frage || '')); return JSON.stringify({ treffer: d.anzahl, eintraege: d.eintraege.slice(0, 12).map(m => ({ kategorie: m.kategorie, thema: m.thema, inhalt: m.inhalt, stand: m.aktualisiert })) }); } catch (e) { return e.code === 401 ? 'Nicht angemeldet – der Boss muss den Tresor (Mond) mit Face ID öffnen.' : e.code === 503 ? 'Gedächtnis ist noch nicht eingerichtet.' : 'Fehler: ' + e.message; } };
    T.jarvis_memory_save = async ({ kategorie, thema, inhalt }) => { try { const d = await call('save', { kategorie, thema, inhalt, quelle: 'Gespräch' }); if (d._status === 409) return JSON.stringify({ widerspruch: true, bisher: d.bisher.inhalt, hinweis: 'Nicht gespeichert. Frag den Boss, ob der alte Eintrag ersetzt werden soll; wenn ja, sag ihm, er soll es im Tresor bestätigen.' }); return d.unveraendert ? 'War schon gespeichert.' : 'Gespeichert.'; } catch (e) { return e.code === 401 ? 'Nicht angemeldet – Tresor (Mond) mit Face ID öffnen.' : 'Fehler: ' + e.message; } };
    T.jarvis_open_vault = async () => { open(); return 'Tresor geöffnet.'; };
    T.jarvis_briefing = async ({ art, neu } = {}) => { try { if (neu) { const r = await call('briefing', { art: art === 'abend' ? 'abend' : 'morgen' }); return JSON.stringify({ text: r.text, quellen: r.quellen }); } const d = await call('briefing'); const b = d.briefings.find(x => !art || x.art === art) || d.briefings[0]; return b ? JSON.stringify({ art: b.art, erstellt: b.erstellt, text: b.text }) : 'Noch kein Briefing vorhanden – mit neu=true erstellen.'; } catch (e) { return e.code === 401 ? 'Nicht angemeldet – Tresor mit Face ID öffnen.' : 'Fehler: ' + e.message; } };
  }
  let eigner = null;
  const btn = () => document.getElementById('vaultBtn');
  function paintBtn() { const b = btn(); if (!b) return; const t = b.querySelector('span'); if (tok) { t.textContent = 'Boss ✓'; b.classList.add('ok'); } else { t.textContent = eigner === false ? 'Einrichten' : 'Face ID'; b.classList.remove('ok'); } }
  fetch(OS + '?a=health').then(r => r.json()).then(h => { eigner = !!h.eigner; paintBtn(); }).catch(() => {});
  async function quickLogin() { try { await passkeyLogin(); paintBtn(); window.APP && APP.toast('Willkommen zurück, Boss.'); return true; } catch (e) { if (e.name !== 'NotAllowedError') window.APP && APP.toast(e.message); return false; } }
  window.VAULT = { open, close, call, get tok() { return tok; }, get eigner() { return eigner; }, login: async () => { await passkeyLogin(); paintBtn(); }, quickLogin,
    startButton: async () => { if (tok) return open(); if (eigner) return quickLogin(); open(); } };
  paintBtn();
  if (/[?&]tresor/.test(location.search)) setTimeout(open, 600);
  if (/[?&]briefing/.test(location.search)) { tab = 'brief'; setTimeout(() => { open(); el.querySelectorAll('.vtabs button').forEach(x => x.classList.toggle('on', x.dataset.t === 'brief')); }, 700); }   // direkter Link: …/jarvis/?tresor
})();
