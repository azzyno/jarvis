/* System: Schnittstellen, Präsenz, Grafik, Module, Protokoll – echte, überprüfbare Werte. */
import { h, badge } from '../dom.js';
import { fold } from '../liquid.js';
import { OS } from '../../os.js';

export async function mount(root) {
  const { api, kernel, resources, bus, log, presence, BUILD } = OS;
  const ifRows = h('div', { class: 'rows' }), modRows = h('div', { class: 'rows' }), gpuRows = h('div', { class: 'rows' }), presRows = h('div', { class: 'rows' }), charonRows = h('div', { class: 'rows', id: 'charon' });
  const logBox = h('pre', { class: 'kv', style: { whiteSpace: 'pre-wrap', margin: 0, maxHeight: '240px', overflow: 'auto' } });
  const probeBtn = h('button', { class: 'liquid-btn primary', type: 'button', text: 'Schnittstellen prüfen', onclick: async () => { probeBtn.disabled = true; probeBtn.textContent = 'Prüfe …'; ifRows.append(h('div', { class: 'loading', style: { margin: '8px 0' } })); await api.probeAll(); probeBtn.disabled = false; probeBtn.textContent = 'Erneut prüfen'; } });
  const row = (t, sub, right) => h('div', { class: 'row' }, h('div', {}, h('b', { text: t }), sub && h('small', { text: sub })), right);
  const kv = t => h('span', { class: 'kv', text: t });
  function draw() {
    ifRows.replaceChildren(...api.list().map(f => row(f.label, `${f.note} · ${f.detail}`, badge(f.status))));
    modRows.replaceChildren(...kernel.status().map(m => row(m.name, m.error || (m.critical ? 'kritisch' : 'isoliert'), badge(m.state === 'bereit' ? 'LIVE' : m.state === 'ausgefallen' ? 'OFFLINE' : 'PRÜFE'))));
    const g = resources.snapshot(), p = presence.current();
    gpuRows.replaceChildren(
      row('Raum', OS.space && OS.space.alive() ? `${OS.space.snapshot().fibres} Nervenfasern · ${OS.space.snapshot().size.join(' × ')} Bildpunkte` : 'ruhiges Standbild', kv(OS.space && OS.space.alive() ? '3D' : 'Bild')),
      row('Qualitätsstufe', g.auto ? 'automatisch nach Bildzeit' : 'fest eingestellt', kv(g.tier)),
      row('Leistungsrückfall', g.overloaded ? '3D für diese Sitzung beendet – Gerät zu langsam' : 'nicht nötig', badge(g.overloaded ? 'VERZÖGERT' : 'LIVE')),
      row('Aktive Grafikkontexte', `seit Start: ${g.contextsTotal} · erlaubt: 1`, kv(String(g.contextsLive))),
      row('Grafikbudget', g.lease ? `vergeben an ${g.lease.owner} (${g.lease.mb} MB)` : 'frei', kv(g.budgetMB + ' MB')),
      row('Bildzeit', 'Mittel der letzten 2 s', kv(g.frameMs ? g.frameMs + ' ms' : '–')),
      row('Absturzschutz', g.hold3d ? '3D pausiert nach wiederholtem Absturz' : g.safe ? 'sicherer Modus nach Absturz' : 'kein Absturz erkannt', badge(g.hold3d ? 'OFFLINE' : g.safe ? 'VERZÖGERT' : 'LIVE')),
      row('Gerät', `${g.device.ios ? 'iOS' : g.device.mobile ? 'Mobil' : 'Desktop'} · Pixeldichte ${g.device.dpr}`, kv(BUILD)),
      row('Fassung', `${OS.version ? OS.version.stand : 'unbekannt'}${OS.version && OS.version.geprueft ? ', geprüft ' + new Date(OS.version.geprueft).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }) : ''}`, kv(OS.version && OS.version.neu ? OS.version.neu + ' bereit' : 'von selbst')));
    if (OS.voice && OS.voice.nutzung) { const n = OS.voice.nutzung(), min = s => `${Math.round(s / 60)} min`; charonRows.replaceChildren(row('Heute gesprochen', `${n.sitzungen} Sitzungen, ${n.gespart} Sätze ohne Google aus dem Gerätespeicher`, kv(min(n.sekunden))), row('Verbrauch', 'Tokens, von Google selbst gemeldet', kv(n.tokens.toLocaleString('de-CH'))), row('Von Google abgewiesen', n.abgelehnt ? `zuletzt ${new Date(n.zuletzt).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}` : 'Das Gratis-Kontingent war heute nie erschöpft', badge(n.abgelehnt ? 'VERZÖGERT' : 'LIVE')), ...(n.vorher || []).slice(0, 6).map(v => row(new Date(v.tag + 'T12:00:00').toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }), `${v.sitzungen} Sitzungen, ${v.abgelehnt} abgewiesen`, kv(min(v.sekunden))))); }
    const f = presence.facts();
    presRows.replaceChildren(row('Aktueller Zustand', 'abgeleitet aus echten Ereignissen', kv(p.label)),
      row('Zuhören', 'Spracherkennung aktiv', kv(f.listening ? 'ja' : 'nein')), row('Sprechen', 'Gerätestimme aktiv', kv(f.speaking ? 'ja' : 'nein')),
      row('Nachdenken / Werkzeuge', 'Antwort des Sprachmodells ausstehend', kv(f.thinking ? (f.toolKind || 'denkt') : 'nein')),
      row('Inaktiv seit', 'Standby nach 60 s ohne Eingabe', kv(Math.round(f.idleMs / 1000) + ' s')));
    logBox.textContent = log.items().slice(-14).map(i => `${new Date(i.t).toLocaleTimeString('de-CH')} ${i.level.toUpperCase().padEnd(5)} ${i.src}: ${i.msg.split('\n')[0]}`).join('\n') || '–';
  }
  const kontRows = h('div', { class: 'rows', id: 'kontingent' }, h('p', { class: 'muted', text: 'Wird geholt …' })); async function ladeKont() { const K = OS.konto; if (!K || !K.an()) return kontRows.replaceChildren(h('p', { class: 'muted', text: 'Sichtbar, sobald du angemeldet bist.' })); const k = await K.tu('kontingent', {}, 15000).catch(e => ({ fehler: e.message })); if (k.fehler || k.gesamt == null) return kontRows.replaceChildren(h('p', { class: 'muted', text: 'Der Server antwortet nicht.' })); kontRows.replaceChildren(row('Du', `Du hast immer Vorrang. ${k.boss_vorrang} sind nur für dich reserviert.`, kv(String(k.boss))), row('Agenten im Hintergrund', `Höchstens ${k.agenten_max}`, kv(String(k.agenten))), row('Entwicklung und Tests', `Höchstens ${k.test_max}, nie aus deinem Vorrat`, kv(String(k.test))), row('Zusammen heute', k.erschoepft.length ? `Google meldet erschöpft: ${k.erschoepft.join(', ')}` : 'Echt gezählt, nie zurückgesetzt', kv(`${k.gesamt} von ${k.gesamt_max}`)), ...Object.entries(k.modelle).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([m, n]) => row(m, k.google[m] && k.google[m].grenze ? `Google erlaubt ${k.google[m].grenze} am Tag` : 'Anfragen an Google', kv(String(n))))); }
  draw();
  const offs = ['api:status', 'kernel:module', 'gpu:tier', 'gpu:lease', 'entity:mode', 'presence'].map(t => bus.on(t, draw));
  const tick = setInterval(draw, 2000);
  /* Messung auf diesem Gerät: Der Boss tippt einmal, JARVIS fährt durch die Orte und zeigt echte Zahlen */
  const last = OS.store.read('messung'), mBox = h('pre', { class: 'kv', id: 'messung', style: { whiteSpace: 'pre-wrap', margin: '10px 0 0' }, text: last ? last.text : 'Noch nicht gemessen.' }), mCopy = h('button', { class: 'liquid-btn', type: 'button', text: 'Kopieren', hidden: !last || null, onclick: e => { const k = e.currentTarget; navigator.clipboard.writeText(mBox.textContent).then(() => { k.textContent = 'Kopiert'; }, () => { k.textContent = 'Kopieren nicht erlaubt'; }); } });
  const mStart = lang => { OS.messung = { lang }; OS.go('#/'); };
  root.append(h('section', { class: 'space', 'aria-labelledby': 'sh' },
    h('p', { class: 'eyebrow', text: 'System' }), h('h1', { class: 'title', id: 'sh', text: 'Alles im Blick.' }),
    h('p', { class: 'muted', style: { maxWidth: '40ch', margin: 0 }, text: 'Was wirklich läuft. Schnittstellen werden nur auf Wunsch geprüft – das schont Kontingente.' }),
    h('div', { class: 'actions', style: { justifyContent: 'flex-start', margin: '18px 0' } }, h('a', { class: 'liquid-btn', href: '#/entwicklung', text: 'Entwicklung' }), h('a', { class: 'liquid-btn', href: '#/verbindung', text: 'Verbindung' })),
    fold('Dieses Gerät messen', 'Bildrate, Ruckler, Ladezeit', b => b.append(h('p', { class: 'muted', style: { fontSize: '13px' }, text: 'JARVIS fährt selbst durch sechs Orte und misst jedes Bild. Kurz: etwa eine Minute. Mit Wärmetest: etwa drei Minuten. Bitte den Bildschirm anlassen.' }), h('div', { class: 'actions', style: { justifyContent: 'flex-start' } }, h('button', { class: 'liquid-btn primary', type: 'button', id: 'messen', text: 'Messen', onclick: () => mStart(false) }), h('button', { class: 'liquid-btn', type: 'button', text: 'Mit Wärmetest', onclick: () => mStart(true) }), mCopy), mBox)),
    fold('Schnittstellen', 'Backend, Sprachmodell, Wetter, Anmeldung', b => b.append(ifRows, h('div', { style: { marginTop: '10px' } }, probeBtn)), true),
    fold('Werkstatt und Postfächer', 'Läuft das Neue auf dem Server wirklich?', b => { const L = h('div', { class: 'rows' }), N = { werkstatt: 'Abgeschottete Maschine', endlos: 'Endlosschleife wird gestoppt', bibliothek: 'Bibliothek geprüft', paket: 'Bibliothek läuft in der Maschine', 'imap.gmail.com': 'Gmail erreichbar', 'imap.mail.me.com': 'iCloud Mail erreichbar' }; const k = h('button', { class: 'liquid-btn', type: 'button', text: 'Prüfen', onclick: async () => { if (!OS.konto || !OS.konto.an()) return L.replaceChildren(h('p', { class: 'muted', text: 'Dafür meldest du dich einmal an.' })); k.disabled = true; const r = await OS.konto.tu('technik', {}, 45000).catch(e => ({ fehler: e.message })); k.disabled = false; L.replaceChildren(...(r.fehler ? [h('p', { class: 'muted', text: r.fehler })] : Object.entries(N).map(([q, t]) => row(t, r[q] ? (r[q].ok ? `in ${r[q].ms} Millisekunden` : r[q].was) : 'nicht geprüft', badge(r[q] && r[q].ok ? 'LIVE' : 'OFFLINE'))))); } }); b.append(h('p', { class: 'muted', text: 'Braucht kein Sprachmodell und kein Kontingent.' }), h('div', { class: 'actions' }, k), L); }),
    fold('Denken', 'Drei Bereiche, eine gemeinsame Grenze', b => { b.append(kontRows); ladeKont(); }),
    fold('Charon', 'Was heute wirklich verbraucht wurde', b => b.append(charonRows)),
    fold('Präsenz', 'Woher die Zustände von JARVIS kommen', b => b.append(presRows)),
    fold('Grafik & Ressourcen', 'ein Kontext, Budget, Qualität, Absturzschutz', b => b.append(gpuRows)),
    fold('Module', 'jedes isoliert in eigener Fehlergrenze', b => b.append(modRows)),
    fold('Protokoll', 'letzte Ereignisse', b => b.append(logBox)),
    h('p', { class: 'muted', style: { fontSize: '12px' } }, 'Das bisherige JARVIS bleibt verfügbar: ', h('a', { href: '../2080/', text: 'JARVIS 2080 öffnen' }), '.')));
  return { unmount() { offs.forEach(f => f()); clearInterval(tick); } };
}
