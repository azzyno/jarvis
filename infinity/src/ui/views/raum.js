/* DER RAUM: die Startansicht. Keine Seite, sondern Beschriftung und Gespräch über der einen 3D-Szene (space/space.js).
   Alles, was hier steht, stammt aus echten Daten oder ist als Simulation gekennzeichnet. */
import { h } from '../dom.js';
import { fmt } from '../module.js';
import { simulate, PROFILES } from '../../mind/future.js';
import { KINDS } from '../../mind/ventures.js';
import { planet } from '../../mind/sky.js';
import { OS } from '../../os.js';

const TXT = [[/gewitter/i, 95], [/schnee/i, 73], [/regen|schauer|niesel/i, 61], [/nebel/i, 45], [/bedeckt/i, 3], [/wolk|bewölk/i, 2], [/klar|sonn|heiter/i, 0]], codeOf = x => x.code ?? (TXT.find(([r]) => r.test(x.wetter || '')) || [0, 3])[1];
/** Wohin gehört dieses Thema? Rein, unit-getestet. */
export function placeFor(text) { const t = String(text).toLowerCase(); if (/\b(wetter|regnet|regen|schnei|schnee|temperatur|warm|kalt|sonne scheint|gewitter|wind)\w*/.test(t)) return 'wetter'; if (/\b(universum|weltall|weltraum|sonnensystem|galaxie|milchstrasse|planet|mars|jupiter|saturn|venus|merkur|neptun|uranus|sterne)\w*/.test(t)) return 'universum'; if (/\b(finanz|geld|vermögen|sparen|spare|aktie|börse|kurs|bitcoin|smi|rendite|budget|miete)\w*/.test(t)) return 'geld'; if (/\b(auftr[aä]g|nexora|onlyhair|kunde|kundin|offerte|song|release|umsatz|arbeit|projekt)\w*/.test(t)) return 'arbeit'; if (/\b(erinner|gedächtnis|weisst du noch|gemerkt)\w*/.test(t)) return 'innen'; if (/\b(erde|kontinent|land|länder)\b/.test(t)) return 'erde'; return null; }

export async function mount(root) {
  const { bus, voice, ai, feedback, store, control, presence } = OS, S = OS.space && OS.space.alive() ? OS.space : null; let gone = false, wx = OS.weather && OS.weather.current ? OS.weather.current() : null, card = null, quiet = 0;
  const v = { start: 10000, monthly: 500, years: 10, profile: 'ausgewogen', ...(store.read('zukunft') || {}) }; if (!PROFILES[v.profile]) v.profile = 'ausgewogen'; let sim = null;
  const big = h('p', { class: 'r-big' }), line = h('p', { class: 'r-line' }), note = h('p', { class: 'r-note' }), head = h('header', { class: 'r-head', 'aria-live': 'polite' }, big, line, note), doors = h('nav', { class: 'r-doors', 'aria-label': 'Hier' }), tags = h('div', { class: 'r-tags' });
  const me = h('p', { class: 'r-me' }), say = h('div', { class: 'r-say', role: 'log', 'aria-live': 'polite', tabindex: '0', 'aria-label': 'Gespräch' }), talk = h('div', { class: 'r-talk' }, me, say), touch = h('div', { class: 'r-touch', role: 'application', 'aria-label': 'Raum. Ziehen zum Umsehen, nach oben oder unten wischen zum Weiterreisen.' });
  root.append(h('section', { class: 'raum', 'aria-label': 'JARVIS' }, h('h1', { class: 'sr', text: 'JARVIS' }), touch, tags, head, talk, doors));
  const swap = (el, t) => { if (el.textContent === t) return; el.textContent = t; el.hidden = !t; }, now = () => (S ? S.place() : place0); let place0 = 'kern';
  const go = to => { feedback.both('light', 'tap'); to.startsWith('#') || to.startsWith('../') ? OS.go(to) : travel(to); };
  const door = (t, to) => h('button', { type: 'button', text: t, onclick: () => (typeof to === 'function' ? to() : go(to)) });

  /* ---------- Beschriftungen im Raum ---------- */
  function tag(el, fn) { tags.append(el); if (S) S.labels.set(el, fn); else el.classList.add('flat'); }
  function clearTags() { if (S) S.labels.clear(); tags.replaceChildren(); }
  const at = (p, dy = 0) => out => { out.copy(S.PLACES[p].at); out.y += dy; return out; };
  /* ---------- Was an welchem Ort steht ---------- */
  const D = {
    kern: { doors: [] },
    wetter: { enter() { const hrs = (wx && wx.stunden || []).slice(0, 24).map(x => ({ code: codeOf(x), temp: x.temp, h: parseInt(x.zeit) || 0, wind: x.wind ?? (wx.jetzt || {}).wind, x })); const j = wx && wx.jetzt; if (j) hrs.unshift({ code: codeOf(j), temp: j.temp, h: new Date().getHours(), wind: j.wind, now: true, x: j }); if (S && hrs.length) { const o = S.need('wetter'); o.set(hrs); o.seek(0); } },
      text() { if (!wx || !wx.jetzt) return ['–', 'Keine Wetterdaten', 'OFFLINE']; const o = S && S.obj.wetter, i = o ? o.index() : 0, k = o && o.hour(), j = wx.jetzt; if (!k || k.now) return [Math.round(j.temp) + '°', `${j.wetter || ''} in ${(wx.ort && wx.ort.name) || 'Bern'}`, `${wx._status === 'LIVE' ? 'Jetzt' : 'Letzter Stand'}${(wx.stunden || []).length ? ' · ziehen für später' : ''}`]; return [Math.round(k.temp) + '°', k.x.wetter || '', `${k.x.zeit}${/uhr/i.test(k.x.zeit) ? '' : ' Uhr'} · Prognose${k.x.regen_prozent != null ? ` · Regen ${k.x.regen_prozent} %` : ''}`]; }, doors: [['Briefing', '#/welt/alltag']] },
    erde: { text: () => ['', 'Erde', 'Tageslicht und Nacht stimmen mit jetzt überein. Wolken sind gestaltet.'], doors: [['Nach Bern eintauchen', () => dive({ type: 'earth', action: 'fly', ort: 'bern' })], ['Weltlage', '#/welt/intelligenz'], ['Kurdistan', '../?zentrale=kurdistan']] },
    universum: { enter() { if (!S) return; ['Merkur', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptun'].forEach(n => { const p = planet(n, new Date()); tag(h('button', { class: 'tag', type: 'button', text: n, onclick: () => { card = [n, `${fmt(p.erde * 149.6, 0)} Mio. km von uns`, `Licht braucht ${fmt(p.erde * 8.317, 0)} Minuten hierher`]; draw(); } }), out => { const o = S.obj.universum; if (!o) return null; const z = S.zoom(); o.pos(n, out); out.y -= (n === 'Jupiter' || n === 'Saturn' ? .36 : .2) * 6.4; return { visible: z > .7 && z < 2.4 }; }); }); },
      text() { const z = S ? S.zoom() : 1; return z < 2.5 ? ['', z < 1.6 ? 'Sonnensystem' : 'Weiter draussen', 'Planeten stehen dort, wo sie jetzt sind. Abstände verkürzt, Grössen vergrössert.'] : ['', 'Milchstrasse', 'Künstlerische Rekonstruktion aus 60’000 Lichtpunkten. Unsere Sonne steht im Orion-Arm.']; }, doors: [['Himmel über Bern', '#/welt/universum']] },
    geld: { enter() { run(); if (S) { tag(h('div', { class: 'tag fig' }), out => { const o = S.obj.geld; return o && o.anchor(out); }); draw(); } },
      text() { if (!sim) return ['', '', '']; const o = S && S.obj.geld, x = o ? o.cursor() : 1, y = Math.round(x * sim.years), b = sim.band[y]; return [fmt(Math.round(b.mid / 1000) * 1000, 0), y === 0 ? 'Franken heute' : `Franken in ${y} ${y === 1 ? 'Jahr' : 'Jahren'}`, `Simulation: ${fmt(v.monthly, 0)} im Monat, ${PROFILES[v.profile].name.toLowerCase()}. In 8 von 10 Verläufen ${fmt(Math.round(b.low / 1000) * 1000, 0)} bis ${fmt(Math.round(b.high / 1000) * 1000, 0)}.`]; },
      doors: [['Weniger sparen', () => more(-100)], ['Mehr sparen', () => more(100)], ['Annahmen', '#/welt/zukunft'], ['Märkte', '#/welt/finanzen'], ['Finanzen', '../?zentrale=finanzen'], ['Immobilien', '#/welt/immobilien']] },
    arbeit: { enter() { if (!S) return; const o = S.need('arbeit'); fill(); o.slabs.forEach((s, i) => tag(h('button', { class: 'tag slab', type: 'button', onclick: () => go(s.it.to) }, h('b', { text: s.it.name })), out => o.anchor(i, out))); },
      text() { const V = OS.ventures; if (!V) return ['', 'Arbeit', '']; const n = V.sums('nexora'), m = V.sums('musik'), p = []; if (n.offen) p.push(`${n.offen} ${n.offen === 1 ? 'Auftrag' : 'Aufträge'} offen`); if (m.offen) p.push(`${m.offen} ${m.offen === 1 ? 'Song' : 'Songs'} in Arbeit`); return ['', p.join(', ') || 'Noch nichts eingetragen', p.length ? 'Das Licht im Stein zeigt, wie weit du bist.' : 'Tippe auf einen Stein und trag den ersten Auftrag ein.']; }, get doors() { return (OS.forge ? OS.forge.list() : []).filter(m => m.pin).slice(0, 4).map(m => [m.plan.titel, '#/welt/projekte']); } },
    innen: { enter() { if (!S) return; const f = [['Transcendence', '#/welt/kern', [.11, .29]], ['Gedächtnis', '#/gedaechtnis', [-.12, .37]], ['Garage', '../?zentrale=fahrzeuge', [.15, .11]], ['Briefing', '#/welt/alltag', [-.15, .17]], ['Einstellungen', '#/einstellungen', [-.10, -.20]], ['System', '#/system', [.15, -.12]]]; f.forEach(([t, to, p]) => tag(h('button', { class: 'tag', type: 'button', text: t, onclick: () => go(to) }), out => out.set(.83 * p[0] + .14, .06 + p[1], -.56 * p[0] + .2))); },
      text() { const n = OS.memory ? OS.memory.list().length : 0, t = OS.tasks ? OS.tasks.open().length : 0; return ['', 'Im Innern', `${n} ${n === 1 ? 'Notiz' : 'Notizen'}, ${t} ${t === 1 ? 'offene Aufgabe' : 'offene Aufgaben'}`]; }, doors: S ? [] : [['Transcendence', '#/welt/kern'], ['Gedächtnis', '#/gedaechtnis'], ['Einstellungen', '#/einstellungen'], ['System', '#/system']] },
    karte: { enter() { if (!S) return; ['wetter', 'erde', 'geld', 'arbeit'].forEach(S.need); if (!sim) run(); D.wetter.enter(); fill(); [['kern', 'JARVIS'], ['wetter', 'Wetter'], ['erde', 'Erde'], ['geld', 'Vermögen'], ['arbeit', 'Arbeit']].forEach(([id, n]) => tag(h('button', { class: 'tag ort', type: 'button', text: n, onclick: () => go(id) }), at(id, id === 'kern' ? 1.05 : id === 'erde' ? .95 : id === 'wetter' ? -.1 : .55))); }, text: () => ['', 'Wohin, Boss?', ''], doors: [['Universum', 'universum'], ['Im Innern', 'innen'], ['Einstellungen', '#/einstellungen'], ['Not-Aus', () => { feedback.haptic('warn'); control.stopped() ? control.release() : control.stop(); }]] },
  };
  function run() { sim = simulate({ ...v, keep: 210 }); if (!S) return; const ends = sim.paths.map(p => p[p.length - 1]), max = ends[Math.floor(ends.length * .975)], mid = sim.band.map(b => b.mid); S.need('geld').set({ paths: [...sim.paths.map((y, i) => ({ y, rank: i / (sim.paths.length - 1), off: ((i * 7919) % 100) / 100 - .5 })), { y: mid, rank: .5, off: 0, main: true }], max, years: sim.years, mid }); }
  function more(d) { v.monthly = Math.max(0, v.monthly + d); store.write('zukunft', v); feedback.both('light', 'tap'); run(); draw(); }
  function fill() { const V = OS.ventures, o = S && S.obj.arbeit; if (!V || !o) return; for (const k of Object.keys(KINDS)) { const L = V.list(k).filter(i => i.schritt !== 'Ausgabe'), n = KINDS[k].steps.length - 1; o.set(k, L.length ? .08 + .84 * L.reduce((a, i) => a + KINDS[k].steps.indexOf(i.schritt) / n, 0) / L.length : 0); } }
  function draw() {
    const d = D[now()] || D.kern, [a, b, c] = card || (d.text ? d.text() : ['', '', '']); swap(big, a || ''); swap(line, b || ''); swap(note, c || ''); head.classList.toggle('word', !a);
    const f = tags.querySelector('.fig'); if (f && sim && S.obj.geld) f.textContent = '';
  }
  function enter() { const id = now(), d = D[id] || D.kern; document.body.dataset.ort = id; clearTags(); card = null; d.enter && d.enter(); doors.replaceChildren(...(d.doors || []).map(([t, to]) => door(t, to))); draw(); }
  function hush() { me.textContent = ''; say.replaceChildren(); delete document.body.dataset.rede; }
  async function travel(id, o) { if (!keep) hush(); if (S) { const p = S.goto(id, o); enter(); await p; } else { place0 = id; enter(); } }
  let keep = false; const follow = id => { if (!id || id === now()) return; keep = true; travel(id).finally(() => { keep = false; }); };
  /** Sturz auf die Erde, dann übernimmt die World Engine denselben Blick */
  async function dive(cmd) { feedback.both('light', 'open'); hush(); if (S) { S.goto('erde'); enter(); const t0 = Date.now(); while (S.flying() && Date.now() - t0 < 5000) await new Promise(r => setTimeout(r, 40)); document.body.dataset.sturz = ''; await S.dive(); delete document.body.dataset.sturz; } OS.earthQueue = cmd; if (!gone) OS.go('#/welt/erde'); }
  OS.raum = { travel, follow, dive, karte: () => travel(now() === 'karte' ? 'kern' : 'karte'), place: now };

  /* ---------- Gespräch: wie Untertitel, nicht wie ein Chat ---------- */
  let thinking = false; const mode = () => { document.body.dataset.mode = voice.listening() ? 'zuhoeren' : thinking || say.childElementCount || me.textContent ? 'gespraech' : 'ruhe'; };
  function words(t) { const p = h('p', { class: 'say' }); String(t).split(/(\s+)/).forEach((w, i) => p.append(/^\s*$/.test(w) ? w : h('span', { style: { '--i': Math.min(i, 90) }, text: w }))); return p; }
  function add(m) { document.body.dataset.rede = ''; clearTimeout(quiet); if (m.role === 'user') { me.textContent = m.content; say.replaceChildren(); thinking = false; } else { thinking = false; const p = words(m.content); if (m.source) p.dataset.quelle = m.source; if (m.action) p.append(h('button', { class: 'act', type: 'button', text: m.action.text, onclick: e => { e.currentTarget.remove(); m.action.run(); } })); if (m.error) p.dataset.error = ''; say.replaceChildren(p); say.scrollTop = 0; } mode(); }
  const offs = [
    bus.on('ai:message', m => { add(m); if (m.role === 'user' && !m.local) follow(placeFor(m.content)); if (m.role === 'assistant' && (!m.error || voice.talking())) voice.speak(m.content); if (m.role === 'assistant') feedback.haptic(m.error ? 'warn' : 'light'); }),
    bus.on('ai:tools', n => { const t = (n || []).join(' '); follow(/weather/.test(t) ? 'wetter' : /market/.test(t) ? 'geld' : /planet/.test(t) ? 'universum' : /memory/.test(t) ? 'innen' : null); }),
    bus.on('ai:state', s => { thinking = s === 'thinking'; mode(); }), bus.on('voice:listening', on => { if (on) { me.textContent = ''; say.replaceChildren(); document.body.dataset.rede = ''; } mode(); }), bus.on('voice:interim', t => { me.textContent = t; }), bus.on('voice:final', t => { me.textContent = t; }),
    bus.on('weather', w => { wx = w; if (now() === 'wetter') enter(); }), bus.on('zentrale', () => { fill(); draw(); }), bus.on('raum:tick', () => { feedback.haptic('light'); draw(); }), bus.on('raum:zug', () => { if (card) card = null; draw(); }),
    bus.on('raum:reise', d => { feedback.both('light', 'tap'); hush(); if (S.step(d) !== null) enter(); else setTimeout(draw, 60); }), bus.on('raum:tipp', e => { if (e.hit) return go(e.hit.to); if (e.place === 'kern') { if (say.childElementCount && !voice.talking()) { hush(); mode(); } else OS.listen(); } else if (e.place === 'erde') dive({ type: 'earth', action: 'fly', ort: 'bern' }); }), bus.on('raum:kneifen', inn => { inn ? now() === 'erde' ? dive({ type: 'earth', action: 'fly', ort: 'bern' }) : now() === 'karte' ? travel('kern') : 0 : travel(now() === 'erde' ? 'universum' : 'karte'); }),
  ];
  if (S) { S.recede(false); S.bind(touch); if (S.place() === 'fern') S.goto('kern', { quick: true }); }
  if (OS.weather) OS.weather.get().then(w => { if (!gone && !wx) { wx = w; if (now() === 'wetter') enter(); } }, () => {});
  const want = OS.takePlace && OS.takePlace(); enter(); if (want) travel(want); mode();
  const esc = e => { if (e.target.closest && e.target.closest('input')) return; if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); bus.emit('raum:reise', -1); } if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); bus.emit('raum:reise', 1); } }; if (S) addEventListener('keydown', esc);
  return { unmount() { gone = true; removeEventListener('keydown', esc); offs.forEach(f => f()); if (S) S.labels.clear(); OS.raum = null; ['mode', 'ort', 'rede', 'sturz'].forEach(k => delete document.body.dataset[k]); } };
}
