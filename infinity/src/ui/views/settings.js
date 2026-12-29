/* Einstellungen: Erscheinung, Darstellung, Bewegung & Effekte, Stimme, Gedächtnis & Daten. Alles abschaltbar. */
import { h, toast } from '../dom.js';
import { fold } from '../liquid.js';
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
    h('p', { class: 'eyebrow', text: 'Einstellungen' }), h('h1', { class: 'title', id: 'eh', text: 'Einstellungen' }),
    fold('Darstellung', 'Qualität und 3D', b => b.append(
      head('Grafikqualität', 'Automatisch passt sich der gemessenen Bildzeit an'),
      seg([['auto', 'Auto'], ['hoch', 'Hoch'], ['ausgewogen', 'Ausgewogen'], ['sparsam', 'Sparsam']], s.quality, v => { resources.setQuality(v); toast('Grafikqualität: ' + v); }, 'Grafikqualität'),
      head('Datenverbrauch', 'Flug über die Schweiz, erster Blick: Sparen rund 6 MB, Normal 11 MB, Voll 40 MB. Was einmal geladen ist, bleibt 60 Tage auf dem Gerät.'),
      seg([['spar', 'Sparen'], ['normal', 'Normal'], ['voll', 'Voll']], s.daten || 'normal', v => { store.set({ daten: v }); toast('Datenverbrauch: ' + ({ spar: 'Sparen', normal: 'Normal', voll: 'Voll' })[v]); }, 'Datenverbrauch'),
      h('div', { class: 'rows' }, sw('3D-Raum', 'Aus = ruhiges Standbild, spart Akku', s.entity3d, v => { store.set({ entity3d: v }); toast(v ? '3D-Raum an – wirkt beim nächsten Öffnen' : '3D-Raum aus'); }, 'set3d')))),
    fold('Bewegung & Effekte', 'Animation, Klänge, Haptik', b => b.append(h('div', { class: 'rows' },
      sw('Bewegung reduzieren', 'Keine Übergänge und Hintergrundanimationen', s.motion === 'reduziert' || s.motion === 'reduced', v => store.set({ motion: v ? 'reduziert' : 'auto' }), 'setMotion'),
      sw('Systemklänge', 'Dezente Klänge beim Öffnen und Zuhören', s.sounds, v => { store.set({ sounds: v }); if (v) feedback.sound('open'); }, 'setSounds'),
      sw('Haptik', 'Spürbare Rückmeldung, wo das Gerät es unterstützt', s.haptics, v => store.set({ haptics: v }), 'setHaptics')))),
    fold('Stimme', 'Spracheingabe und Vorlesen', b => b.append(h('div', { class: 'rows' },
      h('div', { class: 'row' }, h('div', {}, h('b', { text: 'Spracheingabe' }), h('small', { text: voice.canListen ? 'Ein Tipp beginnt das Gespräch, ein zweiter beendet es. Dazwischen redest du frei, machst Pausen oder unterbrichst mich. Nach 45 Sekunden ohne Wortwechsel höre ich nur noch auf «Jarvis», nach drei Minuten schaltet das Mikrofon ab.' : 'Wird von diesem Browser nicht unterstützt' })), h('span', { class: 'badge', 'data-s': voice.canListen ? 'LIVE' : 'NICHT EINGERICHTET', text: voice.canListen ? 'LIVE' : 'NICHT EINGERICHTET' })),
      h('div', { class: 'row', style: { borderBottom: 0, paddingBottom: 0 } }, h('div', {}, h('b', { text: 'Wer zuhört' }), h('small', { text: voice.ohr ? 'Echtzeit: Charon hört und antwortet direkt, deine Stimme geht während des Gesprächs an Google, nach gut einer Minute Stille döst er und wacht auf, sobald jemand spricht, nach dreissig Minuten ist das Mikrofon aus. Auf dem iPhone: Deutsch und Kurmancî, deine Stimme bleibt auf dem Gerät (einmal 342 MB). Kurmancî: Bei vorgelesenen Sätzen fremder Menschen ist rund jedes fünfte Wort falsch, mit Lärm oder schnell gesprochen mehr. Nach jedem kurdischen Satz siehst du, was ich verstanden habe, und kannst es richtigstellen. ' + ((g => g && g.saetze ? `Von dir geprüft: ${g.richtig} von ${g.saetze} Sätzen richtig. ` : '')(store.read('gehoer'))) + ' Server: stärker bei Schweizerdeutsch, deine Sätze gehen an Google, das sie für die Schweiz laut seinen Bedingungen nicht zur Verbesserung seiner Modelle nutzt. Apple: nur Hochdeutsch.' : 'Nur das Gerät. Dieser Browser kann nicht aufnehmen.' })), h('span')), voice.ohr ? seg([['live', 'Echtzeit'], ['lokal', 'iPhone'], ['jarvis', 'Server'], ['geraet', 'Apple']], s.ohr || 'geraet', v => { store.set({ ohr: v }); store.write('live-gefragt', 1); if (v === 'lokal') voice.ladeOhr(); toast(v === 'live' ? 'Charon hört dir direkt zu.' : v === 'lokal' ? 'Deine Stimme bleibt auf diesem Gerät.' : v === 'jarvis' ? 'Red ruhig Schweizerdeutsch.' : 'Apple hört zu.'); }, 'Wer zuhört') : '',
      sw('Antworten vorlesen', voice.canSpeak ? 'Im Live-Gespräch spricht JARVIS immer' : 'Nicht verfügbar', s.speakReplies, v => store.set({ speakReplies: v }), 'setSpeak')),
      head('Klang', 'Charon spricht über Google: Der Text der gesprochenen Antwort geht dorthin, Vertrauliches nur, wenn du es erlaubst. Ohne Netz oder wenn Google ausgelastet ist, übernimmt meine eigene Stimme auf dem iPhone (einmal 111 Megabyte, Kurmancî weitere 39). Mit «iPhone» spreche ich nur damit.'),
      sw('Charon darf Vertrauliches sprechen', 'Finanzen, Unternehmen, Mails, Termine, Dokumente, Gedächtnis. Aus: Das spricht dein iPhone selbst.', s.charonPrivat === true, v => store.set({ charonPrivat: v }), 'setPrivat'),
      seg([['jarvis', 'Charon'], ['eigen', 'iPhone'], ['geraet', 'Apple']], s.stimme, v => { store.set({ stimme: v }); }, 'Klang der Stimme'),
      h('button', { class: 'liquid-btn', type: 'button', text: 'Probe hören', onclick: () => voice.speak('Guten Abend, Boss. Ich bin bereit.', true) }),
      voice.ohr && h('button', { class: 'liquid-btn', type: 'button', text: 'Gehör prüfen', onclick: async e => { const k = e.currentTarget, l = h('div', { class: 'rows hoertest' }); k.disabled = true; k.textContent = 'Ich prüfe …'; k.parentElement.querySelector('.hoertest')?.remove(); k.after(l); await voice.hoertest(r => l.append(h('div', { class: 'row' }, h('div', {}, h('b', { text: r.name }), h('small', { text: 'Gesprochen: ' + r.soll }), h('small', { text: r.fehler ? 'Fehler: ' + r.fehler : `Verstanden: ${r.ist || 'nichts'} (${(r.ms / 1000).toFixed(1)} s, ${r.quelle})` }))))); k.disabled = false; k.textContent = 'Gehör prüfen'; } }))),
    fold('Gedächtnis & Daten', 'Zustimmung, Sicherung, Absturzschutz', b => b.append(h('div', { class: 'rows' },
      sw('Gedächtnis-Zustimmung', 'JARVIS darf sich merken, was du ihm sagst. Bleibt auf diesem Gerät; passende Notizen gehen mit deiner Frage ans Sprachmodell.', s.memoryConsent, v => { store.set({ memoryConsent: v }); toast(v ? 'Zustimmung gespeichert' : 'Zustimmung entzogen'); }, 'setMem')),
      h('p', { class: 'muted', style: { fontSize: '13px' }, text: 'Deine Anmeldung und dein Gedächtnis aus dem bisherigen JARVIS bleiben unverändert auf dem Server. INFINITY liest die Anmeldung dieses Geräts nur mit.' }),
      h('div', { class: 'actions', style: { justifyContent: 'flex-start' } },
        h('a', { class: 'liquid-btn', href: '#/gedaechtnis', text: 'Gedächtnis ansehen' }),
        h('button', { class: 'liquid-btn', type: 'button', text: 'Einstellungen sichern', onclick: () => { const blob = new Blob([JSON.stringify(store.exportAll(), null, 2)], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(blob), download: 'jarvis-infinity-einstellungen.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Sicherung erstellt (ohne Anmeldeschlüssel)'); } }),
        OS.konto && OS.konto.an() ? h('button', { class: 'liquid-btn', type: 'button', text: 'Alles mitnehmen', onclick: async e => { const b = e.currentTarget; b.disabled = true; try { const { mitnehmen } = await import('../../services/ausfuhr.js'); const n = await mitnehmen(OS); toast(`${n.zeilen} Einträge in einer Datei. Bewahr sie sicher auf, sie ist lesbar.`, 7000); } catch (x) { toast(x.message, 6000); } b.disabled = false; } }) : null,
        guard.crashes ? h('button', { class: 'liquid-btn', type: 'button', text: 'Absturzschutz zurücksetzen', onclick: e => { guard.reset(); store.set({ entity3d: true }); e.currentTarget.remove(); toast('Zurückgesetzt – 3D startet wieder normal'); } }) : null))),
    h('p', { class: 'muted', style: { fontSize: '12px' } }, `JARVIS INFINITY 2080 · ${OS.BUILD} · `, h('a', { href: 'assets/kosmos/QUELLEN.txt', target: '_blank', rel: 'noopener', text: 'Bildquellen' }))));
}
