/* KONTO: Anmeldung mit Face ID (Passkey), Abgleich zwischen den Geräten, Mitteilungen, Aufträge auf dem Server.
   – Der Sitzungsschlüssel steht nie im Export und nie im Protokoll.
   – Abgeglichen wird nur, was der Boss einzeln einschaltet. Voreinstellung: nichts.
   – Kennt der Server eine Funktion noch nicht, heisst das «NICHT EINGERICHTET», nicht «Erfolg». */
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), roh = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const ARTEN = { fakt: { name: 'Notizen über dich', key: 'fakten' }, aufgabe: { name: 'Aufgaben', key: 'aufgaben' }, zentrale: { name: 'Aufträge und Songs', key: null }, gespraech: { name: 'Gespräche', key: 'gespraeche' } };
const kurz = s => { let h = 5381; s = JSON.stringify(s); for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length.toString(36); };
/** Unterschied zwischen dem Stand auf dem Gerät und dem zuletzt abgeglichenen. Rein, unit-getestet. */
export function unterschied(art, liste, gesehen, jetzt) { const aus = [], da = new Set(); for (const x of liste) { da.add(x.id); if (gesehen[x.id] !== kurz(x)) aus.push({ art, id: x.id, am: jetzt, d: x }); } for (const id in gesehen) if (!da.has(id)) aus.push({ art, id, am: jetzt, weg: true }); return aus; }
/** Einträge vom Server in eine Liste einfügen. Rein, unit-getestet. */
export function einfuegen(liste, eintraege) { const m = new Map(liste.map(x => [x.id, x])); for (const e of eintraege) e.weg ? m.delete(e.id) : m.set(e.id, { ...e.d, id: e.id }); return [...m.values()].sort((a, b) => (b.am || 0) - (a.am || 0)); }

export function createKonto({ api, store, bus, log, module = {}, nav = navigator }) {
  const post = (a, body = {}, auth = false, t = 20000) => api.call('auth', 'os?a=' + a, { method: 'POST', body, auth, timeout: t, retry: false }); let laeuft = false, wartet = null, kennt = null;
  const an = () => !!store.legacySession(), wahl = () => ({ fakt: false, aufgabe: false, zentrale: false, gespraech: false, ...(store.read('abgleich-wahl') || {}) }), stand = () => ({ seit: 0, gesehen: {}, am: null, ...(store.read('abgleich') || {}) });
  const unbekannt = e => e && e.code === 400 && /unbekannte Aktion/i.test(e.message); const melde = () => bus.emit('konto');
  async function auth(fn) { try { const r = await fn(); return r; } catch (e) { if (e.code === 401) { store.setSession(null); api.mark('auth', 'ANMELDUNG', 'Sitzung abgelaufen'); melde(); } throw e; } }
  const K = {
    an, kannPasskey: () => !!(globalThis.PublicKeyCredential && nav.credentials), wahl, stand: () => stand().am, server: () => kennt,
    async anmelden() { if (!K.kannPasskey()) throw new Error('Dieses Gerät unterstützt keine Passkeys.'); const o = await post('login-start'); let c; try { c = await nav.credentials.get({ publicKey: { ...o, challenge: roh(o.challenge), allowCredentials: (o.allowCredentials || []).map(x => ({ ...x, id: roh(x.id) })), extensions: { prf: { eval: { first: new TextEncoder().encode('jarvis-infinity-tresor-schluessel') } } } } }); } catch (e) { throw new Error(e.name === 'NotAllowedError' ? 'Anmeldung abgebrochen.' : 'Face ID hat nicht geklappt: ' + e.message); }
      const d = await post('login-finish', { id: b64(c.rawId), clientDataJSON: b64(c.response.clientDataJSON), authenticatorData: b64(c.response.authenticatorData), signature: b64(c.response.signature) }); if (!d.token) throw new Error('Der Server hat keine Sitzung geliefert.'); store.setSession(d.token); api.mark('auth', 'LIVE', 'angemeldet'); /* Face ID öffnet zugleich den Tresor: Der Schlüsselteil entsteht im Passkey und wird nie auf dem Gerät gespeichert */ try { const f = c.getClientExtensionResults && c.getClientExtensionResults().prf, p = f && f.results && f.results.first; if (p) await K.tu('tresor-face', { prf: b64(p) }, 15000); } catch (e) { log.warn('tresor', e.message); } melde(); K.werk().catch(() => {}); K.abgleich().catch(() => {}); return true; },
    async abmelden() { try { await post('logout', {}, true); } catch (e) {} store.setSession(null); melde(); },
    /** Aufträge, Profil, Takt. null: der Server kennt das noch nicht */
    async werk() { if (!an()) return null; try { const d = await auth(() => api.call('auth', 'os?a=werk', { auth: true, retry: false, timeout: 15000 })); kennt = true; bus.emit('werk', d); return d; } catch (e) { if (unbekannt(e)) { kennt = false; return null; } throw e; } },
    tu: (a, body, t) => auth(() => post(a, body, true, t)),
    waehle(art, ja) { if (!ARTEN[art]) return; const w = wahl(); w[art] = !!ja; store.write('abgleich-wahl', w); const s = stand(); if (ja) { delete s.gesehen[art]; s.seit = 0; } store.write('abgleich', s); melde(); if (ja) K.abgleich().catch(() => {}); },
    async loesche(art) { const r = await K.tu('sync-loeschen', { art, bestaetigt: true }); K.waehle(art, false); return r.geloescht; },
    async abgleich() {
      if (!an() || laeuft || kennt === false) return null; const w = wahl(), arten = Object.keys(ARTEN).filter(a => w[a] && module[a]); if (!arten.length) return null; laeuft = true;
      try { const s = stand(), jetzt = Date.now(), aend = arten.flatMap(a => unterschied(a, module[a].liste(), s.gesehen[a] || {}, jetzt)).slice(0, 400); let d; try { d = await K.tu('sync', { seit: s.seit, aenderungen: aend }, 25000); kennt = true; } catch (e) { if (unbekannt(e)) { kennt = false; melde(); return null; } throw e; }
        for (const a of arten) { const neu = d.eintraege.filter(e => e.art === a); if (neu.length) { const L = einfuegen(module[a].liste(), neu); if (kurz(L.map(kurz).sort()) !== kurz(module[a].liste().map(kurz).sort())) module[a].setze(L); } s.gesehen[a] = Object.fromEntries(module[a].liste().map(x => [x.id, kurz(x)])); }
        s.seit = d.stand; s.am = Date.now(); store.write('abgleich', s); api.mark('memory', 'LIVE', 'verschlüsselt abgeglichen'); melde(); return { gesendet: aend.length, erhalten: d.eintraege.length, abgelehnt: d.abgelehnt.length }; } catch (e) { log.warn('abgleich', e.message); throw e; } finally { laeuft = false; }
    },
    /** Gründliche Recherche begleiten: anstossen, nachsehen, Ergebnis von selbst melden */
    /** Vorhaben sofort Schritt für Schritt weiterbringen, solange die App offen ist. Ist sie zu, übernimmt der Takt des Servers. */
    async treibe(melde = () => {}) { if (K.treibt || !an()) return; K.treibt = true; try { for (let i = 0; i < 9; i++) { const r = await K.tu('vorhaben', { was: 'schritt' }, 58000).catch(() => null), s = r && r.schritt; if (!s || s.fehler) break; await melde(s); if (s.was === 'abgeschlossen') { const v = ((await K.tu('vorhaben').catch(() => null)) || { vorhaben: [] }).vorhaben.find(x => x.id === s.id); if (v) bus.emit('vorhaben:fertig', v); } } } finally { K.treibt = false; } },
    verfolge(a) { let n = 0; const sieh = async () => { if (++n > 24 || !an()) return; await K.tu('werk-lauf', {}, 58000).catch(() => {}); const d = await K.werk().catch(() => null), x = d && d.auftraege.find(y => y.id === a.id); if (!x) return setTimeout(sieh, 8000); if (x.status === 'fertig') return bus.emit('recherche:fertig', x); if (x.status === 'fehler' || x.status === 'gestoppt') return bus.emit('recherche:fertig', { ...x, ergebnis: '' }); setTimeout(sieh, 6000); }; setTimeout(sieh, 400); },
    anstossen() { if (!an()) return; clearTimeout(wartet); wartet = setTimeout(() => K.abgleich().catch(() => {}), 2500); },
    /** Mitteilungen: nur nach einem Tipp des Boss, nur vom Home-Bildschirm aus (Vorgabe von Apple) */
    async mitteilungen() { if (!('serviceWorker' in nav) || !globalThis.PushManager || !globalThis.Notification) throw new Error('Mitteilungen gehen auf dem iPhone nur, wenn JARVIS auf dem Home-Bildschirm liegt und von dort geöffnet wird.'); if (!an()) throw new Error('Bitte zuerst mit Face ID anmelden.'); const p = await Notification.requestPermission(); if (p !== 'granted') throw new Error('Mitteilungen sind nicht erlaubt. Ändern in den iPhone-Einstellungen.');
      const reg = await nav.serviceWorker.register('sw.js', { scope: './' }); await nav.serviceWorker.ready; const { key } = await api.call('auth', 'os?a=push-key', { retry: false }); const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: roh(key) }); await K.tu('push-sub', { sub: sub.toJSON(), geraet: 'INFINITY ' + (/iPhone/.test(nav.userAgent) ? 'iPhone' : 'Gerät') }); store.write('push', true); melde(); return true; },
  };
  ['fakten', 'aufgaben', 'gespraeche', 'zentrale'].forEach(e => bus.on(e, () => { if (!laeuft) K.anstossen(); }));
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) K.anstossen(); }); setTimeout(() => { K.werk().catch(() => {}); K.anstossen(); }, 1500); return K;
}
