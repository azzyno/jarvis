/* Navigation über die Adresszeile (#/…): Zurück-Taste, Lesezeichen und Wischgeste funktionieren.
   Jede Ansicht wird erst bei Bedarf geladen und läuft in einer eigenen Fehlergrenze.
   Übergänge sind räumlich (View Transitions, wo verfügbar): vorwärts taucht man hinein, zurück tritt man heraus. */

export function parse(hash) {
  const p = String(hash || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean).map(decodeURIComponent);
  return { name: p[0] || 'home', params: p.slice(1) };
}

export function createRouter({ root, routes, bus, log, onFault, redirects = {}, reduced = () => false }) {
  let current = null, token = 0, first = true;
  async function go() {
    const my = ++token, r = parse(location.hash);
    if (redirects[r.name]) { redirects[r.name](); return; }
    const name = routes[r.name] ? r.name : 'home', def = routes[name];
    let mod = null, err = null;
    try { mod = await def.load(); } catch (e) { err = e; }
    if (my !== token) return;   /* inzwischen weiter navigiert */
    const swap = async () => {
      try { current && current.unmount && current.unmount(); } catch (e) { log.error('router', e); }
      current = null;
      document.body.dataset.route = name;
      root.replaceChildren();
      if (err) throw err;
      const view = await mod.mount(root, { params: r.params }) || null;
      if (my !== token) { try { view && view.unmount && view.unmount(); } catch (e) {} return; }   /* während des Ladens weiter navigiert: aufräumen */
      current = view;
      document.title = (def.title ? (typeof def.title === 'function' ? def.title(r.params) : def.title) + ' · ' : '') + 'JARVIS INFINITY';
      bus.emit('route:swap', { name, params: r.params });
    };
    const fault = e => { log.error('ansicht:' + name, e && e.stack || e); root.replaceChildren(onFault(name, e)); bus.emit('route:swap', { name, params: r.params }); };
    const html = document.documentElement;
    if (!first && document.startViewTransition && !reduced()) {
      html.classList.add('vt');
      try {
        const vt = document.startViewTransition(() => swap().catch(fault));
        vt.ready.catch(() => {});   /* abgebrochene Übergänge (schnelles Weiternavigieren, Drehen) sind kein Fehler */
        vt.finished.catch(() => {}).finally(() => html.classList.remove('vt'));
        await vt.updateCallbackDone.catch(() => {});
      } catch (e) { html.classList.remove('vt'); fault(e); }
    } else { try { await swap(); } catch (e) { fault(e); } }
    if (my !== token) return;
    scrollTo(0, 0);
    if (!first) root.focus({ preventScroll: true });
    first = false;
    delete html.dataset.dir;
    bus.emit('route', { name, params: r.params });
  }
  addEventListener('hashchange', go);
  return { start: go, current: () => parse(location.hash) };
}
