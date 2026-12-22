/* TRANSCENDENCE: Was JARVIS gerade wirklich tut. Netz, laufende Aufrufe, Freigaben, Probleme, Autonomie, Not-Aus. */
import { h, badge, toast } from '../dom.js';
import { buildGraph } from '../../mind/graph.js';
import { KINDS, daysTo } from '../../mind/ventures.js';
import { OS } from '../../os.js';

const COL = { ok: '#8fd0ff', slow: '#f0b45a', bad: '#ff7d74', idle: '#7b7566' };
const ago = t => { if (!t) return 'noch nie'; const s = (Date.now() - t) / 1000; return s < 60 ? 'gerade eben' : s < 3600 ? `vor ${Math.round(s / 60)} Min.` : new Date(t).toLocaleString('de-CH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };

export async function mount(root) {
  const { bus, control, kernel, api, tasks, memory, forge, ventures, feedback } = OS; let gone = false, raf = 0, g = null, pos = new Map(), sel = 'core', yaw = .4, pitch = .28, drag = null, vel = 0, last = 0, W = 0, H = 0; const pulses = [];
  const still = document.body.dataset.motion === 'reduziert' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = h('canvas', { class: 'net', role: 'img', 'aria-label': 'Netz der Fähigkeiten, Schnittstellen und Notizen von JARVIS' }), ctx = cv.getContext('2d');
  const info = h('div', { class: 'net-info', 'aria-live': 'polite' }), now = h('div', { class: 'rows' }), asks = h('section', { class: 'panel glass asks', hidden: true }), faults = h('div', { class: 'rows' }), done = h('div', { class: 'rows' }), lv = h('div', { class: 'levels', role: 'radiogroup', 'aria-label': 'Autonomiestufe' });
  const stop = h('button', { class: 'halt', type: 'button', onclick: () => { feedback.haptic('warn'); control.stopped() ? control.release() : control.stop(); } });
  const row = (t, sub, right) => h('div', { class: 'row' }, h('div', {}, h('b', { text: t }), sub && h('small', { text: sub })), right);

  function graph() {
    g = buildGraph({ modules: kernel.status(), ifaces: api.list(), tasks: tasks ? tasks.open() : [], facts: memory ? memory.list() : [], forge: forge ? forge.list().map(m => ({ id: m.id, titel: m.plan.titel })) : [],
      ventures: ventures ? Object.fromEntries(Object.keys(KINDS).map(k => [k, { name: KINDS[k].name, to: '#/welt/' + k, items: ventures.list(k).filter(i => i.schritt !== KINDS[k].end && i.schritt !== 'Ausgabe').map(i => ({ ...i, spät: i.termin && daysTo(i.termin) < 0 })) }])) : {} });
    /* Lage auf Kugelschalen: Kinder liegen in der Nähe ihres Elternknotens */
    const kids = new Map(); g.edges.forEach(([a, b]) => kids.set(a, [...(kids.get(a) || []), b])); pos = new Map([['core', [0, 0, 0]]]); const R = [0, .56, .84, 1];
    const first = kids.get('core') || [], gold = Math.PI * (3 - Math.sqrt(5)); first.forEach((id, i) => { const y = 1 - (i + .5) / first.length * 2, r = Math.sqrt(1 - y * y), a = i * gold; place(id, [Math.cos(a) * r, y * .82, Math.sin(a) * r]); });
    function place(id, d) { const n = g.nodes.find(x => x.id === id), l = Math.hypot(...d) || 1, u = d.map(v => v / l), rr = R[n.ring]; pos.set(id, u.map(v => v * rr)); const ks = kids.get(id) || [], t = Math.abs(u[1]) < .9 ? [0, 1, 0] : [1, 0, 0], x = cross(u, t), z = cross(u, x); ks.forEach((k, i) => { const a = i / ks.length * 6.283 + .7, w = ks.length === 1 ? .12 : .34 + .05 * Math.min(6, ks.length); place(k, u.map((v, q) => v + (x[q] * Math.cos(a) + z[q] * Math.sin(a)) * w)); }); }
  }
  const cross = (a, b) => { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c) || 1; return c.map(v => v / l); };
  const pr = p => { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), x = p[0] * cy - p[2] * sy, z = p[0] * sy + p[2] * cy, y = p[1] * cp - z * sp, zz = p[1] * sp + z * cp, k = 3.6 / (3.6 - zz), wx = Math.min(W * .43, H * .62), wy = Math.min(H * .4, W * .6); return [W / 2 + x * k * wx, H / 2 + y * k * wy, zz, k]; };
  function draw(t) {
    if (gone) return; raf = requestAnimationFrame(draw); if (document.hidden || (last && t - last < 30)) return; const dt = Math.min(60, t - last || 16); last = t;
    if (!drag) { yaw += (still ? 0 : .00011 * dt) + vel; vel *= .93; }
    const off = control.stopped(), q = new Map([...pos].map(([k, p]) => [k, pr(p)])); ctx.clearRect(0, 0, W, H); ctx.lineWidth = 1;
    const line = ([a, b], c, o) => { const A = q.get(a), B = q.get(b); if (!A || !B) return; ctx.globalAlpha = o * (.45 + .55 * ((A[2] + B[2]) / 2 + 1) / 2); ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); };
    g.links.forEach(e => line(e, '#e6c789', .55)); g.edges.forEach(e => line(e, off ? '#6b3b36' : '#5b9fd0', .6));
    /* Impulse: nur bei echten Aufrufen */
    for (let i = pulses.length - 1; i >= 0; i--) { const p = pulses[i]; p.t += dt / (still ? 200 : 620); if (p.t >= p.path.length - 1) { pulses.splice(i, 1); continue; } const k = p.t | 0, A = q.get(p.path[k]), B = q.get(p.path[k + 1]); if (!A || !B) continue; const f = p.t - k, x = A[0] + (B[0] - A[0]) * f, y = A[1] + (B[1] - A[1]) * f, r = ctx.createRadialGradient(x, y, 0, x, y, 13); r.addColorStop(0, p.bad ? '#ff9a90' : '#fff3d6'); r.addColorStop(1, 'transparent'); ctx.globalAlpha = 1; ctx.fillStyle = r; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill(); }
    const run = new Set(control.running().map(a => 'i:' + a.name));
    [...g.nodes].sort((a, b) => q.get(a.id)[2] - q.get(b.id)[2]).forEach(n => { const [x, y, z, k] = q.get(n.id), near = (z + 1) / 2, act = run.has(n.id), c = off ? '#a85a52' : n.kind === 'core' ? '#ffd98f' : ['fact', 'task', 'project', 'forge', 'venture'].includes(n.kind) && n.state === 'ok' ? '#e6c789' : COL[n.state], r = ({ core: 15, module: 6, iface: 4.4, venture: 5.5 }[n.kind] || 3.2) * k * (act ? 1.5 + Math.sin(t / 130) * .3 : 1);
      ctx.globalAlpha = .35 + .65 * near; const gl = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2); gl.addColorStop(0, c + 'aa'); gl.addColorStop(1, c + '00'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      if (n.id === sel) { ctx.strokeStyle = '#fff'; ctx.globalAlpha = .9; ctx.beginPath(); ctx.arc(x, y, r + 6, 0, 7); ctx.stroke(); }
      if (n.kind === 'module' || n.kind === 'venture' || n.id === sel || act) { ctx.globalAlpha = n.id === sel ? 1 : .3 + .6 * near; ctx.font = `${n.id === sel ? 600 : 500} 12.5px -apple-system, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#f5f1e9'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6; if (n.kind !== 'core') ctx.fillText(n.label, Math.max(50, Math.min(W - 50, x)), y - r - 9); ctx.shadowBlur = 0; } });
    ctx.globalAlpha = 1;
  }
  const size = () => { const d = Math.min(3, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
  function pick(e) { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let b = null, bd = 34; for (const n of g.nodes) { const p = pr(pos.get(n.id)), d = Math.hypot(p[0] - x, p[1] - y) - p[2] * 4; if (d < bd) { bd = d; b = n; } } if (b) { sel = b.id; feedback.haptic('light'); drawInfo(); } }
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, far: 0 }; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.abs(dx) + Math.abs(dy); yaw += dx * .007; pitch = Math.max(-1.1, Math.min(1.1, pitch + (e.pointerType === 'mouse' ? dy * .005 : 0))); vel = dx * .0012; drag.x = e.clientX; drag.y = e.clientY; }); cv.addEventListener('pointerup', e => { if (drag && drag.far < 8) pick(e); drag = null; }); cv.addEventListener('pointercancel', () => { drag = null; });

  function drawInfo() { const n = g.nodes.find(x => x.id === sel) || g.nodes[0], ls = g.links.filter(l => l.includes(n.id)).length; info.replaceChildren(...[h('b', { text: n.kind === 'core' ? (control.stopped() ? 'Angehalten' : control.running().length ? 'Arbeitet' : 'Bereit') : n.full || n.label }), h('span', { text: n.kind === 'core' ? `${g.nodes.length - 1} Knoten, ${g.links.length} Zusammenhänge in deinen Einträgen` : [n.info, n.iface && 'letzter Erfolg ' + ago(control.lastSuccess(n.iface)), ls && `${ls} Zusammenhänge`].filter(Boolean).join(' · ') }), n.to && h('a', { href: n.to, text: 'Öffnen' })].filter(Boolean)); }
  function lists() {
    const r = control.running(), a = control.asks(), bad = [...kernel.status().filter(m => m.state === 'ausgefallen').map(m => [m.name, m.error]), ...api.list().filter(f => f.status === 'OFFLINE').map(f => [f.label, `${f.detail} · letzter Erfolg ${ago(control.lastSuccess(f.id))}`])];
    now.replaceChildren(...(r.length ? r.map(x => row(x.label, `läuft seit ${Math.max(0, Math.round((Date.now() - x.start) / 1000))} s`, badge('AKTIV'))) : [h('p', { class: 'muted', text: control.stopped() ? 'Alles angehalten.' : 'Gerade nichts. Ich arbeite nur, wenn du mich brauchst.' })]));
    asks.hidden = !a.length; asks.replaceChildren(h('h2', { text: a.length === 1 ? 'Eine Freigabe wartet' : `${a.length} Freigaben warten` }), ...a.map(x => h('div', { class: 'ask' }, h('p', {}, h('b', { text: x.title }), h('span', { text: x.detail })), h('div', { class: 'actions' }, h('button', { class: 'liquid-btn primary', type: 'button', text: 'Freigeben', onclick: async () => { const res = await control.answer(x.id, true).catch(e => ({ hinweis: e.message })); toast(res && res.status === 'LIVE' ? 'Erledigt, Boss.' : res && res.hinweis || 'Nicht ausgeführt'); } }), h('button', { class: 'liquid-btn', type: 'button', text: 'Ablehnen', onclick: () => control.answer(x.id, false) })))));
    faults.replaceChildren(...(bad.length ? bad.map(([t, s]) => row(t, s, badge('FEHLER'))) : [h('p', { class: 'muted', text: 'Keine Störung bekannt. Ungeprüfte Dienste stehen unter System.' })]));
    done.replaceChildren(...(control.done().length ? control.done().slice(0, 8).map(x => row(x.label, `${ago(x.end)} · ${((x.end - x.start) / 1000).toFixed(1)} s${x.error ? ' · ' + x.error : ''}`, badge(x.ok ? 'ERLEDIGT' : 'FEHLER'))) : [h('p', { class: 'muted', text: 'Seit dem Öffnen noch nichts.' })]));
    stop.textContent = control.stopped() ? 'Wieder freigeben' : 'Not-Aus'; stop.dataset.on = control.stopped() ? 'an' : '';
  }
  const levels = () => lv.replaceChildren(...control.levels.map(l => h('button', { class: 'level', type: 'button', role: 'radio', 'aria-checked': String(control.level() === l.n), disabled: l.locked, onclick: () => { control.setLevel(l.n); feedback.both('light', 'tap'); } }, h('i', { text: l.n }), h('span', {}, h('b', { text: l.name }), h('small', { text: l.text })))));
  const refresh = () => { graph(); drawInfo(); lists(); };
  root.append(h('section', { class: 'space wide kern', 'aria-labelledby': 'wt' }, h('h1', { class: 'title', id: 'wt', text: 'Transcendence' }), cv, info, stop,
    asks, h('div', { class: 'duo' }, h('section', { class: 'panel glass' }, h('h2', { text: 'Läuft gerade' }), now, h('h2', { text: 'Probleme' }), faults), h('section', { class: 'panel glass' }, h('h2', { text: 'Zuletzt erledigt' }), done)),
    h('section', { class: 'panel glass' }, h('h2', { text: 'Was JARVIS selbst darf' }), lv, h('p', { class: 'muted small', text: 'Käufe, Zahlungen, Nachrichten an andere und Veröffentlichungen kann INFINITY nicht auslösen, auf keiner Stufe.' }))));
  size(); graph(); drawInfo(); lists(); levels(); raf = requestAnimationFrame(draw); const ro = new ResizeObserver(size); ro.observe(cv);
  const offs = [bus.on('act:start', a => { if (a.kind !== 'api') return; const id = 'i:' + a.name, e = g.edges.find(x => x[1] === id), up = e && g.edges.find(x => x[1] === e[0]); if (e) pulses.push({ path: [up && up[0], e[0], id].filter(Boolean), t: 0 }); }), bus.on('act:end', a => { if (a.kind !== 'api') return; const id = 'i:' + a.name, e = g.edges.find(x => x[1] === id), up = e && g.edges.find(x => x[1] === e[0]); if (e) pulses.push({ path: [id, e[0], up && up[0]].filter(Boolean), t: 0, bad: !a.ok }); }),
    bus.on('aktiv', () => { lists(); drawInfo(); }), bus.on('kontrolle', () => { levels(); lists(); drawInfo(); }), ...['api:status', 'kernel:module', 'aufgaben', 'fakten', 'zentrale'].map(t => bus.on(t, refresh))], tick = setInterval(lists, 5000);
  return { unmount() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); clearInterval(tick); offs.forEach(f => f()); } };
}
