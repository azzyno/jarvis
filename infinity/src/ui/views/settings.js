/* Einstellungen: Grafik, Bewegung, Zustimmung zum Gedächtnis, Datensicherung. */
import { h, toast } from '../dom.js';
import { OS } from '../../os.js';

export async function mount(root) {
  const { store, resources, guard } = OS;
  const s = store.settings();
  const seg = (opts, val, on) => { const wrap = h('div', { class: 'seg', role: 'group' });
    opts.forEach(([v, l]) => wrap.append(h('button', { type: 'button', 'aria-pressed': String(v === val), text: l, onclick: e => { wrap.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); on(v); } })));
    return wrap; };
  const sw = (label, checked, on, id) => { const i = h('input', { type: 'checkbox', role: 'switch', class: 'switch', id, checked: checked || null, onchange: e => on(e.target.checked) }); return h('label', { class: 'row', for: id }, h('div', {}, h('b', { text: label[0] }), h('small', { text: label[1] })), i); };

  root.append(h('section', { 'aria-labelledby': 'eh' },
    h('p', { class: 'eyebrow', text: 'Einstellungen' }),
    h('h1', { class: 'h1', id: 'eh', text: 'So, wie du willst.' }),
    h('div', { class: 'grid grid-2', style: { marginTop: '16px' } },
      h('div', { class: 'panel glass' },
        h('h2', { class: 'h2', text: 'Darstellung' }),
        h('div', { class: 'row' }, h('div', {}, h('b', { text: 'Grafikqualität' }), h('small', { text: 'Automatisch passt sich der Bildzeit an' })), h('span')),
        seg([['auto', 'Auto'], ['hoch', 'Hoch'], ['ausgewogen', 'Ausgewogen'], ['sparsam', 'Sparsam']], s.quality, v => { resources.setQuality(v); toast('Grafikqualität: ' + v); }),
        h('div', { class: 'rows', style: { marginTop: '10px' } },
          sw(['3D-Präsenz', 'Aus = ruhige Glasgestalt ohne Grafikkontext'], s.entity3d, v => { store.set({ entity3d: v }); toast(v ? '3D-Präsenz an – wirkt beim nächsten Öffnen der Zentrale' : '3D-Präsenz aus'); }, 'set3d'),
          sw(['Bewegung reduzieren', 'Weniger Animation im Hintergrund'], s.motion === 'reduced', v => { store.set({ motion: v ? 'reduced' : 'auto' }); document.body.dataset.motion = v ? 'reduced' : ''; }, 'setMotion'))),
      h('div', { class: 'panel glass' },
        h('h2', { class: 'h2', text: 'Gedächtnis & Daten' }),
        h('div', { class: 'rows' },
          sw(['Gedächtnis-Zustimmung', 'JARVIS darf sich Wichtiges merken (Anbindung in Phase 2)'], s.memoryConsent, v => { store.set({ memoryConsent: v }); toast(v ? 'Zustimmung gespeichert' : 'Zustimmung entzogen'); }, 'setMem')),
        h('p', { class: 'small muted', text: 'Deine Anmeldung und dein Gedächtnis aus dem bisherigen JARVIS bleiben unverändert auf dem Server. INFINITY liest die Anmeldung dieses Geräts nur mit und schreibt nichts hinein.' }),
        h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
          h('button', { class: 'btn', type: 'button', text: 'Einstellungen sichern', onclick: () => { const blob = new Blob([JSON.stringify(store.exportAll(), null, 2)], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(blob), download: 'jarvis-infinity-einstellungen.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Sicherung erstellt (ohne Anmeldeschlüssel)'); } }),
          guard.crashes ? h('button', { class: 'btn', type: 'button', text: 'Absturzschutz zurücksetzen', onclick: e => { guard.reset(); store.set({ entity3d: true }); e.currentTarget.remove(); toast('Zurückgesetzt – 3D startet wieder normal'); } }) : null))),
    h('div', { class: 'panel glass' }, h('h2', { class: 'h2', text: 'Über' }),
      h('p', { class: 'small muted', text: `JARVIS INFINITY 2080 · ${OS.BUILD} · Phase 1: Fundament. Neue Architektur mit isolierten Modulen, einem einzigen Grafikkontext und Absturzschutz.` }))));
}
