/* REGIE des Raums: Orte, Kamerafahrten, Gesten, Licht, Übergabe an die World Engine. Es gibt nur diese eine Szene. */
import { createStage, THREE, WATER } from './stage.js';
import { createMind } from './mind.js';
import { createHimmel } from './himmel.js';
import { createWeather, createWealth, createEarth, createWork, createFirmen } from './phenomena.js';
import { createCosmos } from './cosmos.js';
import { createDay } from './tag.js';
import { createFerne } from './ferne.js';
import { createDeep } from './deep.js';
import { targetKind } from '../mind/kosmos.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/* Lage auf dem Wasser; Kamera relativ zum Ort. d: Abstand im Hochformat */
export const PLACES = {
  kern: { name: 'JARVIS', at: V(-1.9, 0, -15), rays: .10 },   /* Umlaufbahn über dem Boss, Haltung in pose() */
  wetter: { name: 'Wetter', at: V(1.9, 0, -8), dir: V(-.08, .30, 1), d: 3.5, look: V(0, -.66, 0), rays: .10 },
  erde: { name: 'Erde', at: V(-1.9, 0, -15), dir: V(0, -.02, 1), d: 4.5, look: V(0, -.24, 0), rays: .12 },
  universum: { name: 'Universum', at: V(-1.9, 0, -15), rays: .30 },
  geld: { name: 'Vermögen', at: V(2.0, 0, -22), dir: V(-.12, .06, 1), d: 4.0, look: V(0, -.50, 0), rays: .10 },
  tag: { name: 'Dein Tag', at: V(2.5, 0, -27.5), dir: V(-.10, .10, 1), d: 4.3, look: V(0, -.30, 0), rays: .14 },
  arbeit: { name: 'Arbeit', at: V(-1.8, 0, -29), dir: V(.05, -.05, 1), d: 4.25, look: V(0, -.44, 0), rays: .16 },
  firmen: { name: 'Unternehmen', at: V(-7.4, 0, -21), dir: V(.10, .10, 1), d: 4.35, look: V(0, -.40, 0), rays: .14 },
  innen: { name: 'Im Innern', at: V(0, 0, 0), dir: V(.55, .20, .82), d: 1.95, look: V(0, .06, 0), rays: .5 },
  karte: { name: 'Orte', at: V(0, 0, -13), dir: V(0, .42, .9), d: 31, look: V(0, -2.4, 0), rays: .12 },
  fern: { name: '', at: V(0, 0, 0), dir: V(.1, -.03, 1), d: 13.5, look: V(0, .9, 0), rays: .3 },
};
export const ORDER = ['kern', 'tag', 'wetter', 'erde', 'universum', 'geld', 'arbeit', 'innen'];
const QUAL = { hoch: { dpr: 2, samples: 4, reflect: .5, crown: 1500, roots: 420 }, ausgewogen: { dpr: 1.7, samples: 4, reflect: .42, crown: 1250, roots: 360 }, sparsam: { dpr: 1.2, samples: 0, reflect: .3, crown: 760, roots: 220 } };
/* Ziele im tiefen Raum haben ein eigenes Koordinatensystem. d: Abstand, dir: Blickrichtung, lo/hi: Grenzen für zwei Finger */
const DEEP = { loch: { d: 31, dir: [.16, .105, 1], lo: .30, hi: 2.2, look: [0, 0, 0] }, nebel: { d: 6.6, dir: [.12, .06, 1], lo: .22, hi: 1.9, look: [.1, .1, 0] }, galaxie: { d: 4.3, dir: [.1, .78, 1], lo: .22, hi: 1.9, look: [0, 0, 0] }, zentrum: { d: 5.2, dir: [.35, .42, 1], lo: .10, hi: 2.6, look: [0, 0, 0] }, andromeda: { d: 3.7, dir: [.25, .30, 1], lo: .22, hi: 2.2, look: [0, 0, 0] }, dreieck: { d: 4.0, dir: [.1, 1.1, 1], lo: .22, hi: 2.2, look: [0, 0, 0] }, gruppe: { d: 9.0, dir: [-1.0, .62, -.80], lo: .30, hi: 1.7, look: [1.0, .72, -.42] }, exo: { d: 8.6, dir: [.4, .38, 1], lo: .25, hi: 2.0, look: [0, 0, 0] }, weite: { d: 13, dir: [.35, .32, 1], lo: .16, hi: 2.0, look: [0, 0, 0] } };
/* Zwei Finger führen durch die Grössenordnungen: hinaus und wieder hinein */
const HINAUS = { zentrum: 'galaxie', galaxie: 'gruppe', andromeda: 'gruppe', dreieck: 'gruppe', gruppe: 'weite' }, HINEIN = { galaxie: 'zentrum', gruppe: 'galaxie', weite: 'gruppe' }, KARTE = new Set(['gruppe', 'weite', 'exo']);
const logi = (k, L) => { const f = x => 1 / (1 + Math.exp(-L * (2 * x - 1))), a = f(0); return (f(k) - a) / (1 - 2 * a); };   /* sanft weg vom einen Körper, sanft hin zum anderen */
const smooth = x => x * x * x * (x * (x * 6 - 15) + 10);

export function createSpace({ canvas, bus, log, resources, tier, reduced = () => false, workItems = [] }) {
  let Q = QUAL[tier] || QUAL.ausgewogen; const LAB = (() => { try { return localStorage.getItem('inf:labor') === '1' ? .25 : 0; } catch (e) { return 0; } })(), D = q => LAB || Math.min(devicePixelRatio || 1, q.dpr);   /* Laborschalter: Software-Grafik in Tests */
  const S = createStage({ canvas, dpr: D(Q), samples: Q.samples, reflect: Q.reflect }), { scene, camera } = S; resources.contextCreated(); const himmel = createHimmel(S, { fein: tier !== 'sparsam' }); for (const k of ['uHor', 'uZen', 'uGlow', 'uSonne', 'uSunC']) S.wU[k].value = himmel.U[k].value; const offWx = bus.on('weather', w => { himmel.wetter(w && w.jetzt); if (w && w.ort && Number.isFinite(w.ort.lat)) heimat && heimat(w.ort.lat, w.ort.lon); }); let heimat = null;
  const mind = createMind({ crown: Q.crown, roots: Q.roots }); scene.add(mind.group); const obj = { kern: mind };
  const make = { wetter: () => createWeather(), erde: () => createEarth(), geld: () => createWealth(), tag: () => createDay(), arbeit: () => createWork(workItems), firmen: () => createFirmen(), universum: () => { const c = createCosmos(); c.group.scale.setScalar(6.4); return c; } };
  const show = {}, need = id => { if (id === 'innen' || id === 'fern' || id === 'karte') id = 'kern'; if (!obj[id]) { const o = obj[id] = make[id](); o.group.visible = false; if (id !== 'universum') o.group.position.add(V(PLACES[id].at.x, 0, PLACES[id].at.z)); scene.add(o.group); show[id] = 0; bus.emit('raum:entstanden', id); } return obj[id]; };
  let alive = true, borrowed = false, place = 'kern', from = null, t0 = performance.now(), last = 0, clock = 0, grow = 0, grown = false, zoom = 1, zoomV = 1, frozen = false, blur = 0, dim = 1, level = 0, lvlTo = 0, acc = 0, cnt = 0, ghost = null, seat = null;
  const gaze = { x: 0, y: 0, t: 0 }, st = { think: 0, speak: 0, listen: 0, warn: 0, act: 0, sleep: 0 }, cur = { p: V(0, .35, 9.5), l: V(0, .1, 0), f: 38 }, off = { x: 0, y: 0, vx: 0, tx: 0, ty: 0 }, A = V(0, 0, 0), B = V(0, 0, 0), T = V(0, 0, 0), light = V(0, 0, 0), labels = new Map(); let gleit = null, fly = null; let ziel = null, tief = null, hop = null, near = 1, nearV = 1, dip = 0; const deep = createDeep({ fine: tier !== 'sparsam' }), invM = new THREE.Matrix4(); let ferne = null; const weit = () => { if (!ferne) { ferne = createFerne(); scene.add(ferne.group); } return ferne; };
  mind.U.uGrow.value = 0;
  const aspect = () => canvas.clientWidth / Math.max(1, canvas.clientHeight), fit = () => { const a = aspect(); return a < .5 ? .475 / a * .97 : a < .8 ? 1 - (a - .5) * .5 : .80; };
  const cosmosPose = () => { const c = need('universum'), e = need('erde'); return { c, e }; };

  /** Zielhaltung der Kamera für einen Ort */
  function pose(id, out) {
    const P = PLACES[id];
    /* Zuhause ist die Umlaufbahn: unten die wirkliche Erde, wie sie jetzt aussieht, vorne ihr Horizont, darüber die echten Sterne */
    if (id === 'kern') { const R = .64, H = aspect() < .8 ? 1.62 : 1.40, a = aspect() < .8 ? .57 : .72, y = off.x * .55 + Math.sin(clock * .021) * .05, p = a + Math.max(-.12, Math.min(.16, off.y * .3)) + st.think * .015; out.p.set(P.at.x, 0, P.at.z + R * H); out.l.set(Math.sin(y) * Math.sin(p), Math.cos(y) * Math.sin(p), -Math.cos(p)).add(out.p); out.f = 40; return out; }
    if (id === 'universum' && tief) { const D = DEEP[tief], d = V(...D.dir).normalize(); d.applyAxisAngle(V(0, 1, 0), off.x * 1.5); d.y = Math.max(-.97, Math.min(.97, d.y + off.y * .9)); d.normalize(); out.l.set(...D.look); out.p.copy(out.l).addScaledVector(d, D.d * nearV * (tief === 'loch' ? fit() : Math.max(.75, fit()))); out.f = 38; return out; }
    if (id === 'universum' && ziel) { const { c } = cosmosPose(), at = c.pos(ziel, V(0, 0, 0)), R = c.radius(ziel) * 6.4, d = ziel === 'sonne' ? V(.3, .12, 1) : c.pos('sonne', V(0, 0, 0)).sub(at).normalize().applyAxisAngle(V(0, 1, 0), .96); d.applyAxisAngle(V(0, 1, 0), off.x * 1.5); if (ziel === 'Saturn') { const X = V(-.4493, .8934, 0); d.addScaledVector(X, .36 - d.dot(X)); d.y += off.y * .9; } else d.y = Math.max(-.95, Math.min(.95, d.y + .12 + off.y * .9)); d.normalize(); out.l.copy(at);   /* X: Achse des Saturn, so stehen die Ringe offen */ out.p.copy(at).addScaledVector(d, R * (ziel === 'Saturn' ? 12.5 : ziel === 'sonne' ? 9 : 8.2) * nearV * (aspect() < .8 ? fit() : .62)); out.f = 38; return out; }
    if (id === 'universum') { const { c } = cosmosPose(), E = V(P.at.x, 0, P.at.z), sun = c.pos('sonne', V(0, 0, 0)), z = zoomV, k1 = Math.min(1, z), k2 = Math.max(0, Math.min(1, z - 1)), k3 = Math.max(0, z - 2), d = Math.exp(Math.log(4.5) + k1 * 3.05 + k2 * 1.15 + k3 * 3.6) * fit(), dir = V(.25, .10 + .52 * Math.min(1, z), 1).normalize(); dir.applyAxisAngle(V(0, 1, 0), off.x * 2.4); out.l.copy(E).lerp(sun, smooth(Math.min(1, z * .9))); if (k3 > 0) out.l.lerp(c.galaxy(T), smooth(Math.min(1, k3)) * .55); out.p.copy(out.l).addScaledVector(dir, d); out.f = 38; return out; }
    out.l.copy(P.at).add(P.look); const d = V(P.dir.x, P.dir.y, P.dir.z).normalize(), k = id === 'karte' ? .62 : id === 'erde' || id === 'innen' ? .25 : 1; d.applyAxisAngle(V(0, 1, 0), off.x * k); out.p.copy(out.l).addScaledVector(d, P.d * (id === 'karte' ? Math.max(.7, fit()) : fit())); out.p.y = Math.max(WATER + .16, out.p.y + off.y * k); out.f = id === 'karte' ? 32 : 38; return out;
  }
  /* Boden der Umlaufbahn: südlich des Boss, damit er vor dem Horizont liegt */
  let heim = { lat: 46.95, lon: 7.45 }; const boden = () => ({ lat: Math.max(-66, heim.lat - (aspect() < .8 ? 21 : 24)), lon: heim.lon }); function zuhause() { const e = need('erde'), b = boden(); if (tier !== 'sparsam') e.fein(); e.hier(heim.lat, heim.lon); if (place !== 'erde') e.place(b.lat, b.lon); if (!obj.universum) alignCosmos(); }
  const goal = { p: V(0, 0, 0), l: V(0, 0, 0), f: 38 };
  function goto(id, { quick = false, z } = {}) { if (id === 'erde' && !obj.universum) alignCosmos();
    if (!PLACES[id] || !alive) return Promise.resolve(false); need(id === 'universum' ? 'erde' : id); if (id === 'universum') alignCosmos(); if (id === 'kern') zuhause();
    if (z != null) zoom = z; else if (id === 'universum' && place !== 'universum') { zoom = 1; zoomV = 0; }
    if (id !== place && (ziel || tief || hop)) leave();
    const same = id === place; const before = place; from = before; place = id; off.tx = off.ty = 0; frozen = false; if (fly) fly.done(true); if (same) return Promise.resolve(true);
    const dist = cur.p.distanceTo(pose(id, goal).p), dur = reduced() ? .01 : quick ? 1.1 : id === 'universum' ? 5.2 : before === 'universum' ? 3.4 : Math.min(4.2, 1.9 + dist * .045); if (id === 'universum') zoomV = 0;
    bus.emit('raum:ort', { id, from: before });
    return new Promise(res => { fly = { a: { p: cur.p.clone(), l: cur.l.clone(), f: cur.f }, t: 0, dur, up: id === 'karte' || before === 'karte' || id === 'universum' || before === 'universum' ? 0 : Math.min(1.5, dist * .07), z0: 0, uni: id === 'universum', done: x => { fly = null; res(x); if (!x) bus.emit('raum:da', id); } }; });
  }
  const leave = () => { if (tief) { dip = 1; const Z = tief; tief = ziel = null; if (Z) { pose('universum', goal); cur.p.copy(goal.p); cur.l.copy(goal.l); } } ziel = null; hop = null; near = nearV = 1; off.x = off.tx = off.y = off.ty = off.vx = 0; obj.universum && obj.universum.focus(null); };
  /** Zu einem Himmelskörper oder in den tiefen Raum. name: Planet, Mond, 'sonne', 'loch', 'nebel', 'galaxie' oder null (zurück ins Sonnensystem) */
  async function visit(name) {
    if (!alive) return false; const kind = name ? targetKind(name) : null; if (name && !kind) return false; if (place !== 'universum') { goto('universum', { z: 1 }); await new Promise(res => { const t0 = performance.now(), w = setInterval(() => { if (!alive || !fly || fly.t > fly.dur * .74 || performance.now() - t0 > 9000) { clearInterval(w); res(); } }, 40); }); if (!alive || place !== 'universum') return false; }
    if (name === ziel || name === tief && name) return true; const c = need('universum'); zoom = 1; frozen = false; if (fly) fly.done(true);
    if (kind === 'tief' || tief) { hop = { t: 0, dur: reduced() ? .1 : 4.4, to: name, kind, crossed: false, a: { p: cur.p.clone(), l: cur.l.clone() } }; if (KARTE.has(name)) weit(); else if (kind === 'tief') deep.mat(name); }
    else { off.x = off.tx = off.y = off.ty = off.vx = 0; near = nearV = 1; if (!name) c.focus(null); else c.focus(name); ziel = name; zoomV = 1; pose('universum', goal); const D = cur.p.distanceTo(goal.p); fly = { a: { p: cur.p.clone(), l: cur.l.clone(), f: cur.f }, t: 0, dur: reduced() ? .01 : Math.min(6, 3.2 + Math.log(1 + D) * .55), up: 0, lift: Math.min(26, D * .22), log: Math.max(2.2, Math.min(6, Math.log(1 + D) * 1.15)), z0: 0, uni: true, done: () => { fly = null; } }; }
    bus.emit('raum:ziel', name); return true;
  }
  function cross() { gleit = null; const h = hop; h.crossed = true; off.x = off.tx = off.y = off.ty = off.vx = 0; near = 1; nearV = 5.5; if (h.kind === 'tief') { tief = h.to; ziel = null; obj.universum.focus(null); } else { tief = null; ziel = h.to; zoom = zoomV = 1; obj.universum.focus(h.to); if (!h.to) nearV = 1; } pose('universum', goal); cur.p.copy(goal.p); cur.l.copy(goal.l); }
  /* Sonnensystem so an die Erde im Wasser legen, dass Ort, Grösse und Sonnenrichtung übereinstimmen */
  function alignCosmos() { const { c, e } = cosmosPose(); e.update(0, clock, {}); scene.updateMatrixWorld(); e.update(0, clock, {}); c.group.quaternion.identity(); c.group.position.set(0, 0, 0); c.group.updateMatrixWorld(true); const E = c.pos('Erde', V(0, 0, 0)), s = E.clone().negate().normalize(), w = e.U.uSunL.value.clone(); if (Math.abs(w.y) > .55) { w.y = Math.sign(w.y) * .55; w.normalize(); } c.group.quaternion.setFromUnitVectors(s, w); c.group.updateMatrixWorld(true); c.pos('Erde', E); c.group.position.set(PLACES.erde.at.x, 0, PLACES.erde.at.z).sub(E); c.group.updateMatrixWorld(true); c.PL.all.Erde.holder.children.slice(0, 2).forEach(o => { o.visible = false; }); }   /* Kugel und Saum der Erde zeichnet createEarth, der Mond bleibt */

  function frame(dt) {
    clock += dt; const h = S.size[1]; if (!grown) { grow = Math.min(1, grow + dt / (reduced() ? .1 : 3.4)); mind.U.uGrow.value = smooth(Math.min(1, grow)) * 1.02; if (grow >= 1) { grown = true; mind.U.uGrow.value = 1; } }
    off.tx += off.vx * dt; off.vx *= Math.pow(.02, dt); off.x += (off.tx - off.x) * Math.min(1, dt * 7); off.y += (off.ty - off.y) * Math.min(1, dt * 7);
    if (gleit && !hop) { gleit.t += dt; const k = Math.min(1, gleit.t / gleit.dur), e = k * k * (3 - 2 * k); near = nearV = gleit.a * Math.pow(gleit.b / gleit.a, e); off.tx += gleit.dreh * Math.sin(Math.PI * k) * dt; off.ty = gleit.y0 + (gleit.y - gleit.y0) * e; if (k >= 1) gleit = null; }
    zoomV += (zoom - zoomV) * Math.min(1, dt * (fly ? .9 : 1.5)); nearV *= Math.exp(Math.log(near / nearV) * Math.min(1, dt * (hop ? 1.5 : 4))); let warp = 0; dip *= Math.pow(.02, dt); if (dip < .004) dip = 0;
    if (hop) { hop.t += dt; const k = Math.min(1, hop.t / hop.dur), m = .42; if (!hop.crossed && k >= m) cross(); warp = hop.crossed ? Math.pow(1 - (k - m) / (1 - m), 3) : Math.pow(k / m, 3); if (k >= 1) { hop = null; bus.emit('raum:da', 'universum'); } }
    pose(place, goal);
    if (hop) { if (hop.crossed) { cur.p.copy(goal.p); cur.l.copy(goal.l); } else { T.copy(hop.a.l).sub(hop.a.p); cur.p.copy(hop.a.p).addScaledVector(T, warp * .45); cur.l.copy(hop.a.l).addScaledVector(T, .5); } cur.f = goal.f + warp * 62; }
    else if (fly && fly.log) { fly.t += dt; const k = Math.min(1, fly.t / fly.dur), q = k * k * (3 - 2 * k), e = logi(.25 * k + .75 * q, fly.log), arc = Math.sin(Math.PI * e); cur.p.lerpVectors(fly.a.p, goal.p, e); cur.p.y += arc * fly.lift; T.copy(fly.a.l).sub(fly.a.p).normalize(); B.copy(goal.l).sub(cur.p); const far = B.length(); B.normalize(); A.lerpVectors(T, B, smooth(Math.min(1, k * 2.1))).normalize(); cur.l.copy(cur.p).addScaledVector(A, far); cur.f = goal.f + arc * 10; if (k >= 1) fly.done(false); }
    else if (fly) { fly.t += dt; const k = Math.min(1, fly.t / fly.dur), e = smooth(k); cur.p.lerpVectors(fly.a.p, goal.p, e); cur.l.lerpVectors(fly.a.l, goal.l, smooth(Math.min(1, k * 1.12))); const arc = Math.sin(Math.PI * e); cur.p.y += arc * fly.up * .55; cur.f = goal.f + arc * (fly.up ? 9 : 4); if (k >= 1) fly.done(false); }
    else { const k = ziel || tief ? 1 : Math.min(1, dt * (grown ? 5 : 1.15)); cur.p.lerp(goal.p, k); cur.l.lerp(goal.l, k); cur.f += (goal.f - cur.f) * k; }
    /* Atem der Kamera: kaum merklich, nie starr */
    const br = reduced() ? 0 : place === 'universum' ? 0 : place === 'karte' ? .15 : .016; camera.position.copy(cur.p); camera.position.x += Math.sin(clock * .23) * br; camera.position.y += Math.sin(clock * .31 + 1) * br * .7; camera.up.set(fly && fly.up ? Math.sin(Math.PI * smooth(Math.min(1, fly.t / fly.dur))) * .05 : 0, 1, 0); camera.lookAt(cur.l); camera.fov = cur.f;
    const uni = place === 'universum' || (from === 'universum' && fly), fk = fly ? Math.min(1, fly.t / fly.dur * 1.5) : 1, weltraum = o => o === 'kern' || o === 'universum' || o === 'erde', uf = weltraum(place) ? (weltraum(from) || !from || !fly ? 1 : fk) : weltraum(from) && fly ? 1 - fk : 0; camera.near = place === 'universum' && !ziel && !fly ? .3 : .02; camera.far = uf > 0 ? 60000 : 400; const px = 2 * Math.tan(cur.f * Math.PI / 360) / h;
    himmel.update(dt, cur.f, h, S.dpr); mind.mote.visible = himmel.U.uNacht.value > .5 && uf < .5; const deepOn = !!tief; S.wU.uFade.value = 1 - uf; S.water.visible = S.dome.visible = uf < .995; if (uf >= .995) himmel.sterne.visible = himmel.fall.visible = false; S.wU.uC.value.set(0, 0, 0); level += (lvlTo - level) * Math.min(1, dt * 26); lvlTo *= Math.pow(.0006, dt);
    /* Sichtbar ist, was nah ist oder gerade verlassen wird */
    for (const id in obj) { const o = obj[id], P = PLACES[id], on = id === 'universum' ? uni || uf > 0 : id === 'erde' ? uf > 0 && place !== 'universum' || place === 'erde' || place === 'universum' || (from === 'erde' && fly) || (from === 'universum' && fly) || place === 'karte' : id === 'kern' ? place === 'innen' || place === 'karte' || place === 'fern' || from === 'innen' && !!fly : place === id || (from === id && fly) || place === 'karte';
      const want = on ? 1 : 0; show[id] = (show[id] ?? 1) + (want - (show[id] ?? 1)) * Math.min(1, dt * (want ? 1.5 : 3.2)); const s = show[id]; o.group.visible = s > .01 && (id !== 'kern' || on || s > .05); if (!o.group.visible) continue;
      if (id === 'kern') { mind.U.uPx.value = px; mind.U.uFade.value = s * (1 - uf); gaze.t -= dt; if (gaze.t < 0) gaze.x = gaze.y = 0; mind.update(dt, clock, { ...st, level, gaze, eye: camera.position }); }
      else { if (o.U && o.U.uShow) o.U.uShow.value = id === 'universum' ? uf : s; o.update(dt, clock, { px, show: s, zoom: zoomV - 1 + (zoomV > 2 ? (zoomV - 2) * .8 : 0), near: !!ziel, cam: camera, idle: id === 'erde' && place !== 'erde' ? place === 'universum' && zoomV > .1 : !drag && !seat, date: new Date() }); if (id === 'universum') { o.U.uK.value = 6.4; o.U.uGr.value = place === 'kern' || place === 'erde' ? Math.max(1, S.dpr * .75) : 1; if (place === 'kern' || place === 'erde') o.U.uShow.value = uf * 4; o.sys.visible = place === 'universum' || from === 'universum' && !!fly; if (deepOn) o.group.visible = false; } }
      if (id === 'erde' && place === 'universum') o.group.visible = zoomV < 1.75 && !deepOn; }
    if (obj.erde) { const R = obj.erde.U.uRuf.value, laut = st.speak ? .35 + level * 1.5 : st.listen ? .30 + level * .9 : st.think ? .55 : 0, an = place === 'kern' ? 1 : 0; R.x += (laut * an - R.x) * Math.min(1, dt * 3); R.y = (R.y + dt * (st.think ? .42 : st.speak ? .30 : .16)) % 1; R.z += (an - R.z) * Math.min(1, dt * 1.2); if (place === 'kern' && !fly) { const v = obj.erde.view(), b = boden(), k = Math.min(1, dt * .8); obj.erde.place(v.lat + (b.lat - v.lat) * k, v.lon + (((b.lon - v.lon + 540) % 360) - 180) * k); } }
    const L = place === 'universum' && zoomV > .35 ? obj.universum : place === 'kern' && obj.erde ? obj.erde : obj[place] || mind; light.copy(L === mind ? mind.group.position : L.light); scene.updateMatrixWorld();
    const P = PLACES[place]; let fx = null; if (ferne) ferne.zeige(deepOn ? tief : null, px, 1); if (deepOn && KARTE.has(tief)) fx = null; else if (deepOn) fx = deep.aim(tief, camera, { t: clock % 1000, show: 1 }); else if (uni && uf > .3 && zoomV > 1.95 && !ziel) { obj.universum.far.updateMatrixWorld(); fx = deep.aim('galaxie', camera, { inv: invM.copy(obj.universum.far.matrixWorld).invert(), t: clock % 1000, show: Math.min(1, (zoomV - 1.95) / .75) * uf }); }
    S.render(clock % 1000, { fx, warp, light: deepOn || hop || uf > .1 && zoomV > 2.3 ? null : light, rays: P.rays, level: level * .6, blur, exposure: 1.25 * dim * (1 - dip) * (1 - Math.pow(warp, 4) * .97), bloom: ziel && ziel !== 'sonne' ? .07 : place === 'erde' || place === 'kern' ? .10 : .15 }); project();
  }
  /* Beschriftungen folgen ihren Dingen im Raum */
  function project() { if (!labels.size) return; const w = canvas.clientWidth, h = canvas.clientHeight; for (const [el, fn] of labels) { const p = fn(T); if (!p || p.visible === false) { el.style.opacity = 0; el.style.pointerEvents = 'none'; continue; } const d = camera.position.distanceTo(T); T.project(camera); const vis = T.z < 1 && T.z > -1 && Math.abs(T.x) < 1.15 && Math.abs(T.y) < 1.1; const x = Math.max(8, Math.min(w - 8, (T.x * .5 + .5) * w)), y = (-T.y * .5 + .5) * h; el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; const hw = el.offsetWidth / 2 + 10; el.dataset.side = x < hw ? 'l' : x > w - hw ? 'r' : ''; el.style.opacity = vis && (!fly || fly.t > fly.dur * .72) ? 1 : 0; el.style.pointerEvents = vis && !fly ? '' : 'none'; } }

  let raf = 0; function loop(now) { if (!alive || borrowed) return; raf = requestAnimationFrame(loop); if (document.hidden || hold) { last = now; return; } const ms = last ? now - last : 16; if (ms < 14.5) return; last = now; if (frozen && !fly) return; frame(Math.min(.05, ms / 1000)); if (frozenSoon && !fly && ++settle > 40) { frozen = true; } acc += ms; cnt++; if (acc > 2000) { const avg = acc / cnt; resources.report(avg); if (tief && !hop) strahlen(avg); acc = cnt = 0; } }
  /* Sehstrahl-Bilder: Anzahl Strahlen an die gemessene Bildzeit anpassen. Bringt weniger nichts (Stromsparmodus begrenzt auf 30 Bilder), sofort zurück zur vollen Schärfe. */
  let vorher = 0, fest = false; function strahlen(avg) { const R = S.strahlen; if (fest) return; if (vorher) { if (avg > vorher * .92) { R.max = 520000; fest = true; } vorher = 0; return; } if (avg > 21 && R.max > 170000) { vorher = avg; R.max *= .66; } }
  let hold = false, frozenSoon = false, settle = 0;

  /* ---------- Gesten: ziehen = ansehen und bedienen, nach oben oder unten wischen = weiterreisen, zwei Finger = Entfernung ---------- */
  let drag = null, pinch = 0; const pts = new Map();
  function bind(el) {
    el.addEventListener('pointerdown', e => { if (borrowed) return; pts.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); drag = null; } else drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), ax: null }; });
    el.addEventListener('pointermove', e => { gaze.x = (e.clientX / canvas.clientWidth * 2 - 1) * .9; gaze.y = (1 - e.clientY / canvas.clientHeight * 2) * .9; gaze.t = 2.4; if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (place === 'universum' && (ziel || tief)) closer(pinch / d); else if (place === 'universum') { const nz = zoom - Math.log(d / pinch) * .9; if (nz > 3.25) { pts.clear(); visit('gruppe'); } zoom = Math.max(.12, Math.min(nz > 3 ? nz : 3, nz)); bus.emit('raum:zug', place); } else if (Math.abs(d - pinch) > 70) { const inn = d > pinch; pts.clear(); bus.emit('raum:kneifen', inn); } pinch = d; return; } if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.ax && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 9) drag.ax = Math.abs(e.clientX - drag.x0) > Math.abs(e.clientY - drag.y0) * .9 ? 'x' : 'y'; if (drag.ax) { const o = obj[place]; if (o && o.drag && place !== 'universum' && (drag.ax === 'x' || place === 'erde' && Math.abs(e.clientY - drag.y0) < 60)) { if (o.drag(dx, dy)) bus.emit('raum:tick', place); if (place !== 'erde') off.tx = Math.max(-.22, Math.min(.22, off.tx - dx * .0006)); bus.emit('raum:zug', place); } else if (drag.ax === 'x') { off.tx = place === 'karte' ? Math.max(-.3, Math.min(.3, off.tx - dx * .002)) : off.tx - dx * .0052; off.vx = -dx * .10; } else if (ziel || tief) off.ty = Math.max(-1.3, Math.min(1.3, off.ty + dy * .0032)); else off.ty = Math.max(-.3, Math.min(1.1, off.ty + dy * .0022)); if ((ziel || tief) && drag.ax === 'x') off.ty = Math.max(-1.3, Math.min(1.3, off.ty + dy * .0032)); } drag.x = e.clientX; drag.y = e.clientY; });
    const up = e => { const d = drag; pts.delete(e.pointerId); if (!d || pts.size) return; drag = null; const dy = e.clientY - d.y0, dt = performance.now() - d.t; if (d.ax === 'y' && !ziel && !tief && (Math.abs(dy) > 56 && dt < 700 || Math.abs(dy) > 130)) { off.ty = 0; return bus.emit('raum:reise', dy < 0 ? 1 : -1); } if (!d.ax && dt < 450) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(e.clientX / canvas.clientWidth * 2 - 1, 1 - e.clientY / canvas.clientHeight * 2), camera); let hit = null; if (place === 'arbeit' && obj.arbeit) hit = obj.arbeit.hit(r); bus.emit('raum:tipp', { place, hit, x: e.clientX, y: e.clientY }); } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { pts.delete(e.pointerId); drag = null; });
    el.addEventListener('wheel', e => { if (borrowed) return; e.preventDefault(); if (place === 'universum' && (ziel || tief)) closer(Math.exp(e.deltaY * .0012)); else if (place === 'universum') { zoom = Math.max(.12, Math.min(3, zoom + e.deltaY * .0014)); bus.emit('raum:zug', place); } else if (!fly && Math.abs(e.deltaY) > 24 && performance.now() - wheelAt > 900) { wheelAt = performance.now(); bus.emit('raum:reise', e.deltaY > 0 ? 1 : -1); } }, { passive: false });
  }
  /* Näher (f < 1) oder weiter weg. Ganz weit weg führt zurück ins Sonnensystem. */
  function closer(f) { gleit = null; const D = tief ? DEEP[tief] : { lo: .22, hi: 3 }; const vor = near * f; near = Math.max(D.lo, Math.min(D.hi * 1.15, vor)); if (hop || fly) return; if (near > D.hi) { near = 1; visit(tief && HINAUS[tief] || null); } else if (vor < D.lo * .8 && tief && HINEIN[tief]) { near = 1; visit(HINEIN[tief]); } }
  let wheelAt = 0, diveD = 0;
  const step = d => { if (place === 'universum' && (ziel || tief)) { visit(null); return null; } if (place === 'universum') { const n = Math.round(zoom) + d; if (n >= 1 && n <= 3) { zoom = n; bus.emit('raum:zug', place); return null; } } const i = ORDER.indexOf(place === 'karte' || place === 'fern' ? 'kern' : place), id = ORDER[(i + d + ORDER.length) % ORDER.length]; return goto(id, id === 'universum' && d < 0 ? { z: 3 } : {}); };

  const ro = new ResizeObserver(() => { if (!borrowed && alive) { S.resize(canvas.clientWidth, canvas.clientHeight, S.dpr); frozen = false; settle = 0; } }); ro.observe(canvas);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!alive) return; log.warn('raum', 'Grafikkontext verloren'); if (borrowed) bus.emit('world:lost'); alive = false; bus.emit('raum:aus', 'Grafik verloren'); });
  const offTier = bus.on('gpu:tier', t => { const q = QUAL[t.tier]; if (!q || borrowed || !alive) return; Q = q; S.resize(canvas.clientWidth, canvas.clientHeight, D(q)); });
  /* Schnappschuss des letzten Bildes: überdeckt den Wechsel zur World Engine und blendet weich aus */
  function still() { frame(.001); const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); c.className = 'raum-still'; canvas.after(c); return c; }
  const reveal = (ms = 900) => { const g = ghost; ghost = null; if (!g) return; setTimeout(() => { g.style.transition = `opacity ${ms}ms ease`; g.style.opacity = 0; setTimeout(() => { g.width = g.height = 0; g.remove(); }, ms + 60); }, 260); };

  /* gleiche scheinbare Grösse der Erde trotz anderem Blickwinkel der World Engine */
  function matchRange(d) { const a = aspect(), fe = a < 1 ? Math.min(75 * Math.PI / 180, 2 * Math.atan(Math.tan(22.5 * Math.PI / 180) / Math.max(.45, a) * .82)) : Math.PI / 4, size = Math.tan(Math.asin(Math.min(.95, .64 / d))) / Math.tan(cur.f * Math.PI / 360), ang = Math.atan(size * Math.tan(fe / 2)); return Math.max(1.5e6, Math.min(3e7, 6371000 * (1 / Math.sin(ang) - 1))); }
  heimat = (la, lo) => { heim = { lat: la, lon: lo }; if (obj.erde) obj.erde.hier(la, lo); };
  zuhause(); pose('kern', goal); cur.p.copy(goal.p); cur.l.copy(goal.l); cur.f = goal.f;
  raf = requestAnimationFrame(loop);
  return {
    /** Standort des Boss: Dort beginnt das Licht, dorthin schaut die Umlaufbahn */
    heim(lat, lon) { if (Number.isFinite(lat) && Number.isFinite(lon)) heimat(lat, lon); },
    /** Langsame Kamerafahrt auf ein Ziel im tiefen Raum zu: n = Abstand (1 = Ausgangslage), dreh in Bogenmass je Sekunde, y = Höhe */
    naehe(n, sek = 0, dreh = 0, y = off.ty) { if (!tief) return; if (!sek || reduced()) { near = nearV = n; return; } gleit = { a: near, b: n, t: 0, dur: sek, dreh, y0: off.ty, y }; },
    PLACES, ORDER, bind, goto, visit, ziel: () => hop ? hop.to : tief || ziel,
    /** Kamera per Sprache führen */
    look(was) { if (place === 'universum' && (ziel || tief)) { if (was === 'nah') closer(.55); else if (was === 'fern') closer(1.8); else if (was === 'links') off.tx += .7; else if (was === 'rechts') off.tx -= .7; else if (was === 'oben') off.ty = Math.min(1.2, off.ty + .5); else if (was === 'unten') off.ty = Math.max(-1.2, off.ty - .5); else if (was === 'drehen') off.vx = .9; return true; } if (place === 'universum') { if (was === 'nah') zoom = Math.max(.5, zoom - .6); else if (was === 'fern') zoom = Math.min(3, zoom + .8); else off.tx += was === 'links' ? .3 : -.3; return true; } if (was === 'links' || was === 'rechts') { off.tx += was === 'links' ? .35 : -.35; return true; } if (was === 'drehen') { off.vx = .8; return true; } return false; },
    ferne: weit, /** Zeitreise im Sonnensystem. null: jetzt */ zeit(d) { need('erde'); need('universum').zeit(d || new Date()); alignCosmos(); }, step, need, obj, labels, mind, camera, alive: () => alive, place: () => place, flying: () => !!fly || !!hop, zoom: () => zoom, setZoom(z) { zoom = z; }, setState(s) { Object.assign(st, s); }, pulse(v) { lvlTo = Math.max(lvlTo, v); },
    /** Hintergrund für Werkzeuge: fern, weich, dunkel; steht nach der Fahrt still */
    recede(on) { blur = on ? 1 : 0; dim = on ? .26 : 1; frozenSoon = on; frozen = false; settle = 0; },
    hold(v) { hold = v; }, wake() { frozen = false; settle = 0; },
    /** Eintauchen: Kamera stürzt auf die Erde zu, danach übernimmt die World Engine dieselbe Ansicht */
    async dive(lat = 46.9, lon = 7.45) { if (!alive) return; const e = need('erde'); if (place !== 'erde') await goto('erde'); seat = { lat, lon }; const v0 = e.view(), P = PLACES.erde, d0 = P.d, l0 = P.look.y, n = reduced() ? 2 : 60; for (let i = 1; i <= n && alive; i++) { const k = smooth(i / n); let dl = lon - v0.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360; e.place(v0.lat + (lat - v0.lat) * k, v0.lon + dl * k); P.d = d0 * (1 - k * .56); P.look.y = l0 * (1 - k); await new Promise(r => setTimeout(r, 26)); } ghost = still(); diveD = cur.p.distanceTo(P.at); P.d = d0; P.look.y = l0; seat = null; },
    earthView() { const v = obj.erde ? obj.erde.view() : { lat: 40, lon: 8 }; return { lat: v.lat, lon: v.lon, range: matchRange(diveD || cur.p.distanceTo(PLACES.erde.at)) }; },
    borrow() { if (!ghost) ghost = still(); borrowed = true; cancelAnimationFrame(raf); S.free(); return S.renderer; }, reveal, borrowed: () => borrowed,
    giveBack() { if (!borrowed || !alive) return; borrowed = false; diveD = 0; S.own(); last = 0; frozen = false; raf = requestAnimationFrame(loop); if (ghost) reveal(300); },
    himmel, snapshot: () => ({ place, himmel: himmel.stand(), ziel: tief || ziel, sprung: !!hop, zoom: +zoom.toFixed(2), flying: !!fly, borrowed, alive, fibres: mind.fibres, dpr: S.dpr, size: S.size, level: +level.toFixed(3), state: { ...st }, frozen }),
    frame, stage: S,
    dispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); offTier && offTier(); offWx && offWx(); himmel.dispose(); Object.values(obj).forEach(o => o.dispose()); deep.dispose(); ferne && ferne.dispose(); S.dispose(); resources.contextDestroyed(); },
  };
}
