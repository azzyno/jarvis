/* VERSION · erkennt eine neue Fassung von selbst, holt sie vollständig und geprüft, und wechselt in einem ruhigen Moment.
   Die Arbeit macht sw.js. Ohne Dienst (alter Browser, Testserver) bleibt der Weg über einmaliges Neuladen. */
export const neuer = (a, b) => { const z = s => String(s || '').replace(/^\D+/, '').split('.').map(Number), x = z(a), y = z(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
export function createVersion({ BUILD, bus, log, ruhig, nav = navigator, holen = fetch, laden = () => location.reload(), merk = sessionStorage, alle = 6e5 }) {
  let bereit = null, uhr = 0; const V = { build: BUILD, neu: null, geprueft: 0, stand: 'unbekannt' }; const einmal = b => { try { if (merk.getItem('v:geladen') === b) return false; merk.setItem('v:geladen', b); } catch (e) {} return true; };
  const wechsle = () => { if (!bereit) return; if (ruhig()) { clearInterval(uhr); if (einmal(bereit)) laden(); } };
  function gefunden(b) { if (!b || b === BUILD || bereit === b) return; bereit = V.neu = b; V.stand = 'neue Fassung geladen'; log.info('version', `${b} ist da`); bus.emit('version:neu', b); clearInterval(uhr); uhr = setInterval(wechsle, 3000); wechsle(); }
  const dienst = () => nav.serviceWorker && nav.serviceWorker.controller;
  V.pruefe = async () => { try { const r = await holen('dateien.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return false; const m = await r.json(); V.geprueft = Date.now(); if (m.build === BUILD) { V.stand = 'aktuell'; return true; } if (dienst()) nav.serviceWorker.controller.postMessage({ typ: 'pruefe' }); else gefunden(m.build); return true; } catch (e) { V.stand = 'offline'; return false; } };
  V.jetzt = () => { if (bereit) { clearInterval(uhr); laden(); } };
  V.start = async () => { if (!nav.serviceWorker) { await V.pruefe(); return; } nav.serviceWorker.addEventListener('message', e => { const d = e.data || {}; if (d.typ === 'neu') gefunden(d.build); if (d.typ === 'kaputt') { V.stand = 'unvollständig, wird wiederholt'; log.warn('version', d.was); } });
    if (!await V.pruefe()) return; /* kein Verzeichnis: Testserver */ try { await nav.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }); await nav.serviceWorker.ready; } catch (e) { log.info('version', e.message); }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - V.geprueft > 3e4) V.pruefe(); }); addEventListener('pageshow', e => { if (e.persisted) V.pruefe(); }); setInterval(() => !document.hidden && V.pruefe(), alle); };
  return V;
}
