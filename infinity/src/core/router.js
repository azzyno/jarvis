/* Navigation über die Adresszeile (#/…): funktioniert mit Zurück-Taste, Lesezeichen und Wischgeste.
   Jede Ansicht wird erst bei Bedarf geladen und läuft in einer eigenen Fehlergrenze. */

export function parse(hash) {
  const p = String(hash || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean).map(decodeURIComponent);
  return { name: p[0] || 'home', params: p.slice(1) };
}

export function createRouter({ root, routes, bus, log, onFault }) {
  let current = null, token = 0, first = true;
  async function go() {
    const my = ++token, r = parse(location.hash);
    const def = routes[r.name] || routes.home;
    const name = routes[r.name] ? r.name : 'home';
    try { current && current.unmount && current.unmount(); } catch (e) { log.error('router', e); }
    current = null;
    document.body.dataset.route = name;
    document.querySelectorAll('[data-nav]').forEach(a => { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    try {
      const mod = await def.load();
      if (my !== token) return;   // inzwischen weiter navigiert
      root.replaceChildren();
      const view = await mod.mount(root, { params: r.params }) || null;
      if (my !== token) { try { view && view.unmount && view.unmount(); } catch (e) {} return; }   /* während des Ladens weiter navigiert: sofort aufräumen, nichts bleibt hängen */
      current = view;
      document.title = (def.title ? def.title + ' · ' : '') + 'JARVIS INFINITY';
    } catch (e) {
      if (my !== token) return;
      log.error('ansicht:' + name, e && e.stack || e);
      root.replaceChildren(onFault(name, e));
    }
    scrollTo(0, 0);
    if (!first) root.focus({ preventScroll: true });   /* Bildschirmleser landen nach Navigation im neuen Inhalt */
    first = false;
    bus.emit('route', { name, params: r.params });
  }
  addEventListener('hashchange', go);
  return { start: go, current: () => parse(location.hash) };
}
