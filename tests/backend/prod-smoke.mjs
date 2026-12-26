// Produktions-Prüfung ohne Anmeldung: nur öffentliche, lesende Endpunkte. Keine Daten werden verändert.
const B = process.env.API || 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/';
const H = { origin: 'https://azzyno.github.io', 'content-type': 'application/json', ...(!/vercel/.test(process.env.API || '') ? { 'x-region': 'eu-central-1' } : {}) };
const R = []; const check = (n, ok, d) => { R.push({ n, ok: !!ok, d }); console.log(ok ? 'OK  ' : 'FAIL', n, '·', JSON.stringify(d).slice(0, 260)); };
const get = async (p, o = {}) => { const t = Date.now(); try { const r = await fetch(B + p, { headers: H, signal: AbortSignal.timeout(30000), ...o }); const ct = r.headers.get('content-type') || ''; return { s: r.status, ms: Date.now() - t, b: ct.includes('json') ? await r.json() : { bytes: (await r.arrayBuffer()).byteLength, ct } }; } catch (e) { return { s: 0, b: { error: e.message } }; } };
const h = await get('os?a=health'); check('Datenbank, Tresor, Eigentümer', h.s === 200 && h.b.tabellen && h.b.vault && h.b.eigner, h.b);
if (process.env.EXPECT_NEW) { check('Neue Version aktiv', h.b.version === 'omega-2080-transcendence-20', h.b.version); check('Sicherung der bestehenden Tabellen vorhanden', h.b.ort === 'supabase' ? !!h.b.fernsicherung : h.b.sicherung >= 10, h.b.fernsicherung || h.b.sicherung);
  for (const x of ['werk', 'leitung', 'sendung', 'bericht', 'plan', 'sync', 'dauerbetrieb', 'mission', 'vorhaben', 'siri-key', 'ki-frei', 'sitzungen-beenden', 'backup-export']) { const r = await get('os?a=' + x, { method: 'POST', body: '{}' }); check('Geschützt ohne Face ID: ' + x, r.s === 401, r.b); }
  { const r = await get('os?a=tick', { method: 'POST', body: '{}', headers: { ...H, 'x-jarvis-tick': 'eyJhbGciOiJub25lIn0.eyJhdWQiOiJqYXJ2aXMtdGFrdCJ9.x' } }); check('Gefälschter Ausweis abgewiesen', r.s === 401, r.b); }
  { const r = await get('os?a=denk', { method: 'POST', body: '{"messages":[]}', headers: { ...H, origin: 'https://fremd.example' } }); check('Fremde Herkunft abgewiesen', r.s === 403, r.b); }
  { const r = await get('os?a=login-start', { method: 'POST', body: '{}' }); check('Face-ID-Anmeldung bereit', r.s === 200 && r.b.userVerification === 'required' && r.b.rpId === 'azzyno.github.io', { rpId: r.b.rpId, uv: r.b.userVerification }); }
  const s = await get('os?a=setup-status'); check('Neue Aktionen geschützt (401 ohne Face ID)', s.s === 401, s.b); }
const w = await get('weather?lat=46.948&lon=7.4474'); check('Wetter', w.s === 200 && w.b.jetzt, w.b.jetzt);
const n = await get('news'); check('Weltlage', n.s === 200 && (n.b.hotspots || []).length, (n.b.hotspots || []).length);
const qq = await get('quotes'); check('Kurse', qq.s === 200 && (qq.b.kurse || []).length, (qq.b.kurse || []).length);
const se = await get('search?q=Bern'); check('Nachrichtensuche', se.s === 200 && (se.b.artikel || []).length, (se.b.artikel || []).length);
const ro = await get('route?from=Bern&to=Thun'); check('Route Bern–Thun', ro.s === 200 && (ro.b.auto || ro.b.verkehr), Object.keys(ro.b));
const fl = await get('flights?lat=46.9&lon=7.4&nm=40'); check('Flugverkehr (oder ehrlich 503)', fl.s === 200 || fl.s === 503, { s: fl.s, total: fl.b.total });
const sa = await get('sats'); check('Satelliten', sa.s === 200, sa.s === 200 ? Object.keys(sa.b).slice(0, 5) : { s: sa.s, b: sa.b });
const wc = await get('webcams?lat=46.948&lon=7.4474'); check('Webcams', wc.s === 200, wc.s === 200 ? Object.keys(wc.b).slice(0, 5) : { s: wc.s, b: wc.b });
const ce = await get('os?a=cesium'); check('Cesium-Token wird ausgegeben (Wert nicht protokolliert)', ce.s === 200 && !!ce.b.token, { token: !!ce.b.token });
const ch = await get('chat', { method: 'POST', headers: { ...H, 'x-jarvis-bereich': 'test' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'Antworte nur mit dem Wort bereit.' }] }) }); check('KI-Chat', ch.s === 200 && ch.b.message, ch.b.quelle || ch.b);
const tt = await get('tts', { method: 'POST', body: JSON.stringify({ text: 'Systemprüfung abgeschlossen, Boss.' }) }); check('Stimme Charon', tt.s === 200 && tt.b.bytes > 5000, tt.b);
const fails = R.filter(x => !x.ok).length; console.log('\nPRODUKTION:', R.length - fails, 'von', R.length, 'bestanden');
(await import('node:fs')).writeFileSync('prod-smoke.json', JSON.stringify(R, null, 2)); process.exit(fails ? 1 : 0);
