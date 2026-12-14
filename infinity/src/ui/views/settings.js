/* Einstellungen: Erscheinung, Darstellung, Bewegung & Effekte, Stimme, Gedächtnis & Daten. Alles abschaltbar. */
import { h, toast } from '../dom.js';
import { fold } from '../liquid.js';
import { formPicker } from './home.js';
import { OS } from '../../os.js';

export async function mount(root) {
  const { store, resources, guard, voice, feedback } = OS;
  const s = store.settings();
  const seg = (opts, val, on, label) => { const w = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    opts.forEach(([v, l]) => w.append(h('button', { type: 'button', 'aria-pressed': String(v === val), text: l, onclick: e => { w.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); feedback.both('light', 'tap'); on(v); } })));
    return w; };
  const sw = (title, sub, checked, on, id) => h('label', { class: 'row', for: id }, h('div', {}, h('b', { text: title }), h('small', { text: sub })),
    h('input', { type: 'checkbox', role: 'switch', class: 'switch', id, checked: checked || null, onchange: e => { feedback.haptic('light'); on(e.target.checked); } }));
  const head = (t, sub) => h('div', { class: 'row', style: { borderBottom: 0, paddingBottom: 0 } }, h('div', {}, h('b', { text: t }), h('small', { text: sub })), h('span'));

  root.append(h('section', { class: 'space', 'aria-labelledby': 'eh' },
    h('p', { class: 'eyebrow', text: 'Einstellungen' }), h('h1', { class: 'title', id: 'eh', text: 'So, wie du willst.' }),
    fold('Erscheinung', 'Wie JARVIS sich zeigt', b => b.append(formPicker(), h('p', { class: 'muted', style: { fontSize: '12px', margin: '10px 2px 0' }, text: 'Auch per Sprache: «Form Neural», «Form Sentinel» …' })), true),
    fold('Darstellung', 'Qualität, 3D, Startsequenz', b => b.append(
      head('Grafikqualität', 'Automatisch passt sich der gemessenen Bildzeit an'),
      seg([['auto', 'Auto'], ['hoch', 'Hoch'], ['ausgewogen', 'Ausgewogen'], ['sparsam', 'Sparsam']], s.quality, v => { resources.setQuality(v); toast('Grafikqualität: ' + v); }, 'Grafikqualität'),
      h('div', { class: 'rows' }, sw('3D-Präsenz', 'Aus = ruhige Glasgestalt ohne Grafikkontext', s.entity3d, v => { store.set({ entity3d: v }); toast(v ? '3D-Präsenz an – wirkt beim nächsten Öffnen der Zentrale' : '3D-Präsenz aus'); }, 'set3d')),
      head('Startsequenz', 'Automatisch: voll beim ersten Öffnen, danach kurz'),
      seg([['auto', 'Automatisch'], ['voll', 'Immer voll'], ['kurz', 'Kurz'], ['aus', 'Aus']], s.intro || 'auto', v => store.set({ intro: v }), 'Startsequenz'))),
    fold('Bewegung & Effekte', 'Animation, Lichtteilchen, Klänge, Haptik', b => b.append(h('div', { class: 'rows' },
      sw('Bewegung reduzieren', 'Keine Übergänge und Hintergrundanimationen', s.motion === 'reduziert' || s.motion === 'reduced', v => store.set({ motion: v ? 'reduziert' : 'auto' }), 'setMotion'),
      sw('Lichtteilchen', 'Feine Partikel um JARVIS', s.particles, v => store.set({ particles: v }), 'setParticles'),
      sw('Systemklänge', 'Dezente Klänge beim Öffnen und Zuhören', s.sounds, v => { store.set({ sounds: v }); if (v) feedback.sound('open'); }, 'setSounds'),
      sw('Haptik', 'Spürbare Rückmeldung, wo das Gerät es unterstützt', s.haptics, v => store.set({ haptics: v }), 'setHaptics')))),
    fold('Stimme', 'Spracheingabe und Vorlesen', b => b.append(h('div', { class: 'rows' },
      h('div', { class: 'row' }, h('div', {}, h('b', { text: 'Spracheingabe' }), h('small', { text: voice.canListen ? 'Tippe auf das Mikrofon in der Kapsel' : 'Wird von diesem Browser nicht unterstützt' })), h('span', { class: 'badge', 'data-s': voice.canListen ? 'LIVE' : 'NICHT EINGERICHTET', text: voice.canListen ? 'LIVE' : 'NICHT EINGERICHTET' })),
      sw('Antworten vorlesen', voice.canSpeak ? 'Mit der Gerätestimme. Die tiefe JARVIS-Stimme folgt in einer späteren Phase.' : 'Nicht verfügbar', s.speakReplies, v => store.set({ speakReplies: v }), 'setSpeak')))),
    fold('Gedächtnis & Daten', 'Zustimmung, Sicherung, Absturzschutz', b => b.append(h('div', { class: 'rows' },
      sw('Gedächtnis-Zustimmung', 'JARVIS darf sich Wichtiges merken (Anbindung folgt)', s.memoryConsent, v => { store.set({ memoryConsent: v }); toast(v ? 'Zustimmung gespeichert' : 'Zustimmung entzogen'); }, 'setMem')),
      h('p', { class: 'muted', style: { fontSize: '13px' }, text: 'Deine Anmeldung und dein Gedächtnis aus dem bisherigen JARVIS bleiben unverändert auf dem Server. INFINITY liest die Anmeldung dieses Geräts nur mit.' }),
      h('div', { class: 'actions', style: { justifyContent: 'flex-start' } },
        h('button', { class: 'liquid-btn', type: 'button', text: 'Einstellungen sichern', onclick: () => { const blob = new Blob([JSON.stringify(store.exportAll(), null, 2)], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(blob), download: 'jarvis-infinity-einstellungen.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Sicherung erstellt (ohne Anmeldeschlüssel)'); } }),
        guard.crashes ? h('button', { class: 'liquid-btn', type: 'button', text: 'Absturzschutz zurücksetzen', onclick: e => { guard.reset(); store.set({ entity3d: true }); e.currentTarget.remove(); toast('Zurückgesetzt – 3D startet wieder normal'); } }) : null))),
    h('p', { class: 'muted', style: { fontSize: '12px' }, text: `JARVIS INFINITY 2080 · ${OS.BUILD} · Liquid Reality` })));
}
