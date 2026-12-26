/* Wache: Startet JARVIS nicht innert 20 Sekunden, liegt meist ein halber Speicherstand vor. Dann räumt sie einmal auf und lädt frisch. Daten des Boss bleiben unberührt. */
setTimeout(async function () {
  if (document.documentElement.dataset.ready === '1') return; try { if (sessionStorage.getItem('wache')) return; sessionStorage.setItem('wache', '1'); } catch (e) { return; }
  try { for (const k of await caches.keys()) await caches.delete(k); const R = await navigator.serviceWorker.getRegistrations(); for (const r of R) if (r.scope.includes('/infinity/') && r.active) r.active.postMessage({ typ: 'vergiss' }); } catch (e) {}
  location.reload();
}, 20000);
