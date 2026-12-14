/* System: Schnittstellen, Präsenz, Grafik, Module, Protokoll – echte, überprüfbare Werte. */
import { h, badge } from '../dom.js';
import { fold } from '../liquid.js';
import { OS } from '../../os.js';

export async function mount(root) {
  const { api, kernel, resources, bus, log, presence, BUILD } = OS;
  const ifRows = h('div', { class: 'rows' }), modRows = h('div', { class: 'rows' }), gpuRows = h('div', { class: 'rows' }), presRows = h('div', { class: 'rows' });
  const logBox = h('pre', { class: 'kv', style: { whiteSpace: 'pre-wrap', margin: 0, maxHeight: '240px', overflow: 'auto' } });
  const probeBtn = h('button', { class: 'liquid-btn primary', type: 'button', text: 'Schnittstellen prüfen', onclick: async () => { probeBtn.disabled = true; probeBtn.textContent = 'Prüfe …'; ifRows.append(h('div', { class: 'loading', style: { margin: '8px 0' } })); await api.probeAll(); probeBtn.disabled = false; probeBtn.textContent = 'Erneut prüfen'; } });
  const row = (t, sub, right) => h('div', { class: 'row' }, h('div', {}, h('b', { text: t }), sub && h('small', { text: sub })), right);
  const kv = t => h('span', { class: 'kv', text: t });
  function draw() {
    ifRows.replaceChildren(...api.list().map(f => row(f.label, `${f.note} · ${f.detail}`, badge(f.status))));
    modRows.replaceChildren(...kernel.status().map(m => row(m.name, m.error || (m.critical ? 'kritisch' : 'isoliert'), badge(m.state === 'bereit' ? 'LIVE' : m.state === 'ausgefallen' ? 'OFFLINE' : 'PRÜFE'))));
    const g = resources.snapshot(), p = presence.current(), mode = OS.entityMode;
    gpuRows.replaceChildren(
      row('Präsenz-Renderer', { worker: 'eigener Renderthread (OffscreenCanvas)', main: 'Hauptthread', css: 'CSS-Gestalt – kein Grafikkontext' }[mode] || '–', kv(mode === 'css' ? 'CSS' : '3D')),
      row('Erscheinungsform', 'gewählt in Einstellungen oder per Sprache', kv(OS.store.settings().form || 'core')),
      row('Qualitätsstufe', g.auto ? 'automatisch nach Bildzeit' : 'fest eingestellt', kv(g.tier)),
      row('Leistungsrückfall', g.overloaded ? '3D für diese Sitzung beendet – Gerät zu langsam' : 'nicht nötig', badge(g.overloaded ? 'VERZÖGERT' : 'LIVE')),
      row('Aktive Grafikkontexte', `seit Start: ${g.contextsTotal} · erlaubt: 1`, kv(String(g.contextsLive))),
      row('Grafikbudget', g.lease ? `vergeben an ${g.lease.owner} (${g.lease.mb} MB)` : 'frei', kv(g.budgetMB + ' MB')),
      row('Bildzeit', 'Mittel der letzten 2 s', kv(g.frameMs ? g.frameMs + ' ms' : '–')),
      row('Absturzschutz', g.hold3d ? '3D pausiert nach wiederholtem Absturz' : g.safe ? 'sicherer Modus nach Absturz' : 'kein Absturz erkannt', badge(g.hold3d ? 'OFFLINE' : g.safe ? 'VERZÖGERT' : 'LIVE')),
      row('Gerät', `${g.device.ios ? 'iOS' : g.device.mobile ? 'Mobil' : 'Desktop'} · Pixeldichte ${g.device.dpr}`, kv(BUILD)));
    const f = presence.facts();
    presRows.replaceChildren(row('Aktueller Zustand', 'abgeleitet aus echten Ereignissen', kv(p.label)),
      row('Zuhören', 'Spracherkennung aktiv', kv(f.listening ? 'ja' : 'nein')), row('Sprechen', 'Gerätestimme aktiv', kv(f.speaking ? 'ja' : 'nein')),
      row('Nachdenken / Werkzeuge', 'Antwort des Sprachmodells ausstehend', kv(f.thinking ? (f.toolKind || 'denkt') : 'nein')),
      row('Inaktiv seit', 'Standby nach 60 s ohne Eingabe', kv(Math.round(f.idleMs / 1000) + ' s')));
    logBox.textContent = log.items().slice(-14).map(i => `${new Date(i.t).toLocaleTimeString('de-CH')} ${i.level.toUpperCase().padEnd(5)} ${i.src}: ${i.msg.split('\n')[0]}`).join('\n') || '–';
  }
  draw();
  const offs = ['api:status', 'kernel:module', 'gpu:tier', 'gpu:lease', 'entity:mode', 'presence'].map(t => bus.on(t, draw));
  const tick = setInterval(draw, 2000);
  root.append(h('section', { class: 'space', 'aria-labelledby': 'sh' },
    h('p', { class: 'eyebrow', text: 'System' }), h('h1', { class: 'title', id: 'sh', text: 'Alles im Blick.' }),
    h('p', { class: 'muted', style: { maxWidth: '40ch', margin: 0 }, text: 'Was wirklich läuft. Schnittstellen werden nur auf Wunsch geprüft – das schont Kontingente.' }),
    fold('Schnittstellen', 'Backend, Sprachmodell, Wetter, Anmeldung', b => b.append(ifRows, h('div', { style: { marginTop: '10px' } }, probeBtn)), true),
    fold('Präsenz', 'Woher die Zustände von JARVIS kommen', b => b.append(presRows)),
    fold('Grafik & Ressourcen', 'ein Kontext, Budget, Qualität, Absturzschutz', b => b.append(gpuRows)),
    fold('Module', 'jedes isoliert in eigener Fehlergrenze', b => b.append(modRows)),
    fold('Protokoll', 'letzte Ereignisse', b => b.append(logBox)),
    h('p', { class: 'muted', style: { fontSize: '12px' } }, 'Das bisherige JARVIS bleibt verfügbar: ', h('a', { href: '../2080/', text: 'JARVIS 2080 öffnen' }), '.')));
  return { unmount() { offs.forEach(f => f()); clearInterval(tick); } };
}
