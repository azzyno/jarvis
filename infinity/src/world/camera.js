/* WORLD ENGINE · Kamera-Modi und Kamerasicherung
   Modi: weltraum, orbit, drohne, frei, ueberflug, fussgaenger, fahrzeug, verfolgen, tour, kino
   Sicherung in jedem Bild: Kamera nie unter dem Gelände, nie in Gebäuden, Mindesthöhe über Grund, Sichtlinie zum Ziel frei.
   Vor jedem Flug: Höhe am Ziel geladen? Geometrie und Detailstufe vorhanden? Sonst kontrollierter Rückfall auf eine sichere Ansicht. */
import { ecef, geodetic, enuBasis, PLACES } from './geo.js';

export const MODES = {
  weltraum: 'Weltraum', orbit: 'Orbit', drohne: 'Drohne', frei: 'Freier Flug', ueberflug: 'Stadtüberflug',
  fussgaenger: 'Fussgänger', fahrzeug: 'Fahrzeug', verfolgen: 'Fahrzeug folgen', tour: 'Stadtrundgang', kino: 'Kino',
};

export function createCamera(engine, { heights, getCity, getLife, bus, log }) {
  const v = engine.view;
  let mode = 'frei', job = null, rides = null, warn = null;
  const D = Math.PI / 180;
  /* Sicherheitsabstände */
  const CLEAR = { grund: 2.2, gebaeude: 6 };

  /* Kamera aus Augpunkt und Blick setzen (für Fussgänger/Fahrzeug) */
  function lookFrom(lat, lon, alt, heading, pitch, range = 40) {
    const b = enuBasis(lat, lon), p = ecef(lat, lon, alt), hp = heading * D, pp = pitch * D;
    const dl = [Math.sin(hp) * Math.cos(pp), Math.cos(hp) * Math.cos(pp), Math.sin(pp)];
    const dir = [0, 1, 2].map(i => dl[0] * b.e[i] + dl[1] * b.n[i] + dl[2] * b.u[i]);
    const t = geodetic(...p.map((x, i) => x + dir[i] * range));
    Object.assign(v, { lat: t.lat, lon: t.lon, h: t.h, range, heading, pitch });
  }

  function obstacleAt(lat, lon) {
    const g = heights.height(lat, lon); const c = getCity(); let top = null;
    if (c && c.obstacles) { const [x, y] = c.local(lat, lon); top = c.obstacles.top(x, y); }
    return { ground: g, top };
  }
  /* In jedem Bild: Kamera korrigieren (engine ruft das vor place() auf) */
  function constrain(view, camPose) {
    if (view.range > 120000) return;
    /* Ziel liegt auf dem Gelände (nicht darunter, nicht schwebend) – ausser bei Fussgänger/Fahrzeug, die setzen h selbst */
    if (mode !== 'fussgaenger' && mode !== 'fahrzeug' && mode !== 'verfolgen') { const g = heights.height(view.lat, view.lon); if (g != null) view.h = Math.abs(g - view.h) > 40 ? g : view.h + (g - view.h) * .2; }
    const street = mode === 'fussgaenger' || mode === 'fahrzeug' || mode === 'verfolgen';
    for (let k = 0; k < 4; k++) {
      const pose = camPose(view), cp = geodetic(...pose.pos), o = obstacleAt(cp.lat, cp.lon);
      /* Strassenmodi bewegen sich auf echten Wegen: nur der Boden zählt (Gebäuderaster ist zu grob für Trottoirs) */
      const need = Math.max(o.ground != null ? o.ground + (street ? 1.1 : CLEAR.grund) : -1e9, !street && o.top != null ? o.top + CLEAR.gebaeude : -1e9);
      if (cp.h >= need) break;
      /* zuerst steiler blicken (Kamera hebt sich über dem Ziel), dann Abstand verkleinern */
      if (view.pitch > -80) view.pitch = Math.max(-80, view.pitch - 4); else view.range = Math.max(30, view.range * .85);
      warn = 'Kamera angehoben (Hindernis)';
    }
    /* Sichtlinie: Gebäude zwischen Kamera und Ziel? → steiler */
    const c = getCity();
    if (c && c.obstacles && view.range < 2500 && mode !== 'fussgaenger' && mode !== 'fahrzeug') {
      const pose = camPose(view), a = geodetic(...pose.pos);
      for (let s = .15; s < .95; s += .1) {
        const la = a.lat + (view.lat - a.lat) * s, lo = a.lon + (view.lon - a.lon) * s, hh = a.h + (view.h - a.h) * s;
        const [x, y] = c.local(la, lo), top = c.obstacles.top(x, y);
        if (top != null && top > hh) { view.pitch = Math.max(-85, view.pitch - 1.5); break; }
      }
    }
  }

  /** Prüfung vor einem Flug: Höhe am Ziel geladen, Ziel in Daten, Detail verfügbar */
  async function preflight(t) {
    const r = { ok: true, hinweise: [] };
    if (t.range < 150000) {
      const ok = await heights.ensure(t.lat, t.lon);
      if (!ok) r.hinweise.push('Kein Höhenmodell für diesen Ort – Ansicht aus sicherer Höhe');
      const g = heights.height(t.lat, t.lon);
      t.h = g ?? 0;
      if (!ok && t.range < 6000) { t.range = 6000; t.pitch = Math.min(t.pitch, -45); r.ok = false; }
    }
    return r;
  }
  async function fly(t, opts = {}) {
    stop(); const target = { heading: v.heading, pitch: v.pitch, ...t };
    const pf = await preflight(target);
    pf.hinweise.forEach(h => bus.emit('world:hint', h));
    return engine.flyTo(target, opts);
  }
  /** langsam um das Ziel schwenken, ohne den Abstand zu ändern */
  function schwenk(grad = 2) { stop(); mode = 'orbit'; loop(dt => { v.heading = (v.heading + Math.min(dt, .1) * grad + 360) % 360; }); }
  function stop() { if (job) { job.cancel = true; job = null; } rides = null; }
  function setMode(m, opts = {}) {
    stop(); mode = m; bus.emit('world:mode', m);
    const city = getCity(), life = getLife();
    if (m === 'weltraum') return fly({ range: 2.2e7, pitch: -90, heading: 0 });
    if (m === 'orbit') { loop(dt => { v.heading = (v.heading + dt * 6) % 360; }); return fly({ range: Math.max(1500, Math.min(v.range, 9000)), pitch: -38 }); }
    if (m === 'drohne') { loop(dt => { v.heading = (v.heading + dt * 3) % 360; }); return fly({ range: 420, pitch: -32 }); }
    if (m === 'frei') return;
    if (m === 'ueberflug' || m === 'tour') return tour(m === 'tour' ? TOUR_STREET : TOUR_AIR);
    if (m === 'kino') return cinema();
    if (m === 'fussgaenger') return walk(opts.start, opts);
    if (m === 'fahrzeug' || m === 'verfolgen') {
      const car = life && life.pick && life.pick(v.lat, v.lon);
      if (!car || !city) { bus.emit('world:hint', 'Kein simuliertes Fahrzeug in der Nähe – zuerst eine Stadt öffnen'); mode = 'frei'; return; }
      rides = car; return;
    }
  }
  function loop(fn) { const j = { cancel: false }; job = j; let last = performance.now(); const tick = () => { if (j.cancel) return; const n = performance.now(); fn((n - last) / 1000); last = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  async function tour(stops) {
    const j = { cancel: false }; job = j;
    for (const s of stops) { if (j.cancel) return; await fly({ ...s, h: undefined }, { duration: s.dur || 6000, arc: false }); bus.emit('world:tour', s.name); await new Promise(r => setTimeout(r, s.hold || 2500)); }
    if (!j.cancel) { mode = 'frei'; bus.emit('world:mode', 'frei'); }
  }
  async function cinema() {
    const j = { cancel: false }; job = j;
    const shots = [{ ...PLACES['bern'], range: 2600, pitch: -24, heading: 250 }, { lat: 46.9476, lon: 7.4434, range: 300, pitch: -14, heading: 78 }, { lat: 46.9466, lon: 7.4560, range: 900, pitch: -22, heading: 300 }, { lat: 46.9478, lon: 7.4475, range: 180, pitch: -10, heading: 100 }];
    while (!j.cancel) for (const s of shots) { if (j.cancel) return; await fly(s, { duration: 9000, arc: false }); loop(dt => { v.heading += dt * 1.2; v.range *= 1 - dt * .01; }); await new Promise(r => setTimeout(r, 5000)); if (job && job !== j) { job.cancel = true; job = j; } }
  }
  /* Fussgänger: Augenhöhe 1,65 m, entlang eines echten Fusswegs/Trottoirs der Referenzstrasse, Kopf leicht pendelnd */
  async function walk(start = WALK_ROUTE, { bis = null, vor = 0, tempo = 1.35 } = {}) {
    const city = getCity(); if (!city) { bus.emit('world:hint', 'Fussgängeransicht nur in einer geladenen Stadt'); mode = 'frei'; return; }
    /* Referenzweg aus echten OSM-Achsen: Spitalgasse → Marktgasse, zusammenhängend verkettet, 2,5 m neben der Achse */
    const chain = streetChain(city, ['Spitalgasse', 'Marktgasse', 'Kramgasse']);
    if (chain && chain.length > 8) start = chain.map(([x, y]) => city.geo(x, y));
    /* jeden Wegpunkt auf die nächste echte Strassen-/Wegachse setzen – nie durch Häuser */
    const axes = city.graphs.road.concat(city.graphs.foot.filter(f => !f.side));
    const snap = ([x, y]) => { let best = [x, y], bd = 40; for (const r of axes) for (let i = 0; i < r.g.length - 1; i++) { const a = r.g[i], b = r.g[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = [px, py]; } } return best; };
    const axisRoute = start.map(([la, lo]) => snap(city.local(la, lo)));
    /* 4,5 m rechts der Achse gehen: neben Tram und Bus, vor den Lauben */
    const route = axisRoute.map((p, i) => { const a = axisRoute[Math.max(0, i - 1)], b = axisRoute[Math.min(axisRoute.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + (b[1] - a[1]) / L * 4.5, p[1] - (b[0] - a[0]) / L * 4.5]; });
    const acc = [0]; for (let i = 1; i < route.length; i++) acc.push(acc[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
    const L = acc[acc.length - 1]; let s = 0, head = null; if (bis) { const [zx, zy] = city.local(...bis); let bd = 1e9, bi = 0; route.forEach((q, i) => { const d = Math.hypot(q[0] - zx, q[1] - zy); if (d < bd) { bd = d; bi = i; } }); s = Math.max(0, acc[bi] - vor); }
    let i0 = 1; while (i0 < acc.length - 1 && acc[i0] < s) i0++; const k0 = (s - acc[i0 - 1]) / (acc[i0] - acc[i0 - 1] || 1), first = city.geo(route[i0 - 1][0] + (route[i0][0] - route[i0 - 1][0]) * k0, route[i0 - 1][1] + (route[i0][1] - route[i0 - 1][1]) * k0); await fly({ lat: first[0], lon: first[1], range: 60, pitch: -20 }, { duration: 3200, arc: true });
    mode = 'fussgaenger';
    loop(dt => {
      s = (s + dt * tempo) % L; let i = 1; while (i < acc.length - 1 && acc[i] < s) i++;
      const a = route[i - 1], b = route[i], k = (s - acc[i - 1]) / (acc[i] - acc[i - 1] || 1), x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
      const hd = Math.atan2(b[0] - a[0], b[1] - a[1]) / D; head = head == null ? hd : head + ((((hd - head) % 360) + 540) % 360 - 180) * Math.min(1, dt * 1.5);
      const [la, lo] = city.geo(x, y), g = city.ground(x, y), bob = Math.sin(s * 5.2) * .025;
      lookFrom(la, lo, g + 1.65 + bob, head, -3 + Math.sin(s * .4) * 1.2, 30);
    });
  }
  function update() {
    if (!rides) return;
    const p = rides.pose && rides.pose(); if (!p) { rides = null; return; }
    if (mode === 'fahrzeug') lookFrom(p.lat, p.lon, p.h + 1.25, p.heading, -4, 30);
    else lookFrom(...behind(p, 11, 3.6), p.heading, -11, 22);
  }
  function behind(p, back, up) { const b = enuBasis(p.lat, p.lon), h = p.heading * D, e = -Math.sin(h) * back, n = -Math.cos(h) * back; const pos = ecef(p.lat, p.lon, p.h + up).map((x, i) => x + e * b.e[i] + n * b.n[i]); const g = geodetic(...pos); return [g.lat, g.lon, Math.max(g.h, (heights.height(g.lat, g.lon) ?? 0) + 2)]; }

  /** auf Augenhöhe an einem Ort stehen (Referenzansichten, Abnahmebilder) */
  async function stand(lat, lon, heading, pitch = -2) {
    stop(); await heights.ensure(lat, lon);
    /* auf den nächsten echten Strassen- oder Wegpunkt setzen – nie in ein Gebäude */
    const c = getCity();
    if (c) { const [x, y] = c.local(lat, lon); let best = null, bd = 30;
      for (const r of c.graphs.road.concat(c.graphs.foot.filter(f => !f.side))) for (let i = 0; i < r.g.length - 1; i++) { const a = r.g[i], b = r.g[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = [px, py]; } }
      if (best) [lat, lon] = c.geo(best[0], best[1]); }
    const g = heights.height(lat, lon) ?? 0; mode = 'fussgaenger'; bus.emit('world:mode', mode);
    lookFrom(lat, lon, g + 1.65, heading, pitch, 30);
  }
  return { schwenk, constrain, setMode, fly, stop, update, lookFrom, stand, get mode() { return mode; }, get warn() { const w = warn; warn = null; return w; }, preflight };
}

/* Referenzweg Bern: Bahnhofplatz → Spitalgasse → Bärenplatz → Marktgasse (unter den Lauben bleibt man auf dem Trottoir) */
export const WALK_ROUTE = [[46.94795, 7.44115], [46.94806, 7.44190], [46.94813, 7.44262], [46.94818, 7.44330], [46.94815, 7.44420], [46.94806, 7.44500], [46.94800, 7.44580], [46.94796, 7.44660], [46.94796, 7.44740]];
const TOUR_AIR = [
  { name: 'Bern – Altstadt', lat: 46.9480, lon: 7.4510, range: 2200, pitch: -32, heading: 250, dur: 7000 },
  { name: 'Bundeshaus', lat: 46.9466, lon: 7.4443, range: 700, pitch: -26, heading: 350, dur: 6000 },
  { name: 'Zytglogge', lat: 46.94796, lon: 7.44754, range: 420, pitch: -24, heading: 100, dur: 6000 },
  { name: 'Münster', lat: 46.94713, lon: 7.45109, range: 520, pitch: -28, heading: 60, dur: 6000 },
  { name: 'Aare und Nydeggbrücke', lat: 46.9483, lon: 7.4594, range: 800, pitch: -22, heading: 260, dur: 6000 },
];
const TOUR_STREET = [
  { name: 'Bahnhofplatz', lat: 46.9483, lon: 7.4403, range: 160, pitch: -16, heading: 110, dur: 6000 },
  { name: 'Bärenplatz', lat: 46.9478, lon: 7.4436, range: 150, pitch: -15, heading: 355, dur: 6000 },
  { name: 'Marktgasse', lat: 46.9480, lon: 7.4458, range: 150, pitch: -14, heading: 90, dur: 6000 },
  { name: 'Zytglogge', lat: 46.94797, lon: 7.4470, range: 140, pitch: -10, heading: 90, dur: 6000 },
];

/* Achsen mit Namen in Reihenfolge verketten (Endpunkt an Anfangspunkt), seitlich versetzt */
function streetChain(city, names) {
  const segs = city.graphs.road.filter(r => names.includes(r.name)).map(r => r.g.slice());
  if (!segs.length) return null;
  /* Start: westlichster Punkt */
  let cur = segs.reduce((a, b) => (Math.min(b[0][0], b[b.length - 1][0]) < Math.min(a[0][0], a[a.length - 1][0]) ? b : a));
  if (cur[0][0] > cur[cur.length - 1][0]) cur.reverse();
  const used = new Set([cur]), out = cur.slice();
  for (let k = 0; k < 60; k++) {
    const end = out[out.length - 1]; let best = null, bd = 6, flip = false;
    for (const sg of segs) { if (used.has(sg)) continue; const d0 = Math.hypot(sg[0][0] - end[0], sg[0][1] - end[1]), d1 = Math.hypot(sg[sg.length - 1][0] - end[0], sg[sg.length - 1][1] - end[1]);
      if (d0 < bd && sg[sg.length - 1][0] > end[0] - 5) { bd = d0; best = sg; flip = false; } if (d1 < bd && sg[0][0] > end[0] - 5) { bd = d1; best = sg; flip = true; } }
    if (!best) break; used.add(best); const add = flip ? best.slice().reverse() : best; out.push(...add.slice(1));
  }
  /* 2,5 m rechts der Achse (Blickrichtung Osten: Südseite) */
  return out.map((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + (b[1] - a[1]) / L * 2.5, p[1] - (b[0] - a[0]) / L * 2.5]; });
}
