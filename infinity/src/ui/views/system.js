/* System: Schnittstellen, Module, Grafik und Absturzschutz – mit echten, überprüfbaren Werten. */
import { h, badge } from '../dom.js';
import { OS } from '../../os.js';

export async function mount(root) {
  const { api, kernel, resources, bus, log, BUILD } = OS;
  const ifRows = h('div', { class: 'rows' });
  const modRows = h('div', { class: 'rows' });
  const gpuRows = h('div', { class: 'rows' });
  const logBox = h('pre', { class: 'kv', style: { whiteSpace: 'pre-wrap', margin: 0, maxHeight: '220px', overflow: 'auto' } });
  const probeBtn = h('button', { class: 'btn primary', type: 'button', text: 'Schnittstellen prüfen', onclick: async () => { probeBtn.disabled = true; probeBtn.textContent = 'Prüfe …'; await api.probeAll(); probeBtn.disabled = false; probeBtn.textContent = 'Erneut prüfen'; } });

  const row = (title, sub, right) => h('div', { class: 'row' }, h('div', {}, h('b', { text: title }), sub && h('small', { text: sub })), right);
  function draw() {
    ifRows.replaceChildren(...api.list().map(f => row(f.label, `${f.note} · ${f.detail}`, badge(f.status))));
    modRows.replaceChildren(...kernel.status().map(m => row(m.name, m.error || (m.critical ? 'kritisch' : 'isoliert'), badge(m.state === 'bereit' ? 'LIVE' : m.state === 'ausgefallen' ? 'OFFLINE' : 'PRÜFE'))));
    const g = resources.snapshot();
    gpuRows.replaceChildren(
      row('Präsenz-Renderer', { worker: 'eigener Renderthread (OffscreenCanvas)', main: 'Hauptthread', css: 'CSS-Gestalt (kein Grafikkontext)' }[document.body.dataset.entity === 'gl' ? (OS.entityMode || 'worker') : 'css'] || '–', h('span', { class: 'kv', text: document.body.dataset.entity === 'gl' ? '3D' : 'CSS' })),
      row('Qualitätsstufe', g.auto ? 'automatisch nach Bildzeit' : 'fest eingestellt', h('span', { class: 'kv', text: g.tier })),
      row('Leistungsrückfall', g.overloaded ? '3D für diese Sitzung beendet – Gerät zu langsam für flüssige Darstellung' : 'nicht nötig', badge(g.overloaded ? 'VERZÖGERT' : 'LIVE')),
      row('Aktive Grafikkontexte', `seit Start erstellt: ${g.contextsTotal} · erlaubt: 1`, h('span', { class: 'kv', text: String(g.contextsLive) })),
      row('Grafikbudget', g.lease ? `vergeben an ${g.lease.owner} (${g.lease.mb} MB)` : 'frei', h('span', { class: 'kv', text: g.budgetMB + ' MB' })),
      row('Bildzeit', 'Mittel der letzten 2 s', h('span', { class: 'kv', text: g.frameMs ? g.frameMs + ' ms' : '–' })),
      row('Absturzschutz', g.hold3d ? '3D pausiert nach wiederholtem Absturz' : g.safe ? 'sicherer Modus nach Absturz' : 'kein Absturz erkannt', badge(g.hold3d ? 'OFFLINE' : g.safe ? 'VERZÖGERT' : 'LIVE')),
      row('Gerät', `${g.device.ios ? 'iOS' : g.device.mobile ? 'Mobil' : 'Desktop'} · Pixeldichte ${g.device.dpr}${g.device.memoryGB ? ' · ' + g.device.memoryGB + ' GB' : ''}`, h('span', { class: 'kv', text: BUILD })));
    logBox.textContent = log.items().slice(-14).map(i => `${new Date(i.t).toLocaleTimeString('de-CH')} ${i.level.toUpperCase().padEnd(5)} ${i.src}: ${i.msg.split('\n')[0]}`).join('\n') || '–';
  }
  draw();
  const offs = ['api:status', 'kernel:module', 'gpu:tier', 'gpu:lease', 'entity:mode'].map(t => bus.on(t, draw));
  const tick = setInterval(draw, 2000);

  root.append(h('section', { 'aria-labelledby': 'sh' },
    h('p', { class: 'eyebrow', text: 'System' }),
    h('h1', { class: 'h1', id: 'sh', text: 'Alles im Blick.' }),
    h('p', { class: 'muted', style: { margin: '0 0 18px', maxWidth: '62ch' }, text: 'Hier steht, was wirklich läuft. Schnittstellen werden nur geprüft, wenn du es willst – das schont Kontingente.' }),
    h('div', { class: 'grid grid-2' },
      h('div', { class: 'panel glass' }, h('h2', { class: 'h2', text: 'Schnittstellen' }), ifRows, h('div', { style: { marginTop: '12px' } }, probeBtn)),
      h('div', {},
        h('div', { class: 'panel glass' }, h('h2', { class: 'h2', text: 'Grafik & Ressourcen' }), gpuRows),
        h('div', { class: 'panel glass' }, h('h2', { class: 'h2', text: 'Module' }), modRows))),
    h('div', { class: 'panel glass' }, h('h2', { class: 'h2', text: 'Protokoll' }), logBox),
    h('p', { class: 'small muted' }, 'Das bisherige JARVIS bleibt verfügbar: ', h('a', { href: '../2080/', text: 'JARVIS 2080 öffnen' }), '.')));
  return { unmount() { offs.forEach(f => f()); clearInterval(tick); } };
}
