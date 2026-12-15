/* WORLD ENGINE · Lebendige Simulation (Status: SIMULATION – keine Live-Positionen)
   Fahrzeuge fahren auf echten OSM-Strassen rechts, in Fahrtrichtung (Einbahn beachtet), halten Abstand, halten an Ampeln.
   Trams nur auf Tramgleisen, Halt an Haltestellen. Busse auf Hauptachsen. Fussgänger auf Trottoirs, Fusswegen und Plätzen.
   Bodenkontakt: Höhe aus dem Gelände an Vorder- und Hinterachse → Neigung. Detailstufe nach Kameraabstand und Leistung. */
import { THREE } from './engine.js';
import { vehicleGeometry, vehicleMaterial, personGeometry, personMaterial, VEHICLE_TYPES } from './models.js';

const PAINT = [[.92, .92, .9], [.06, .06, .07], [.55, .57, .6], [.28, .3, .33], [.1, .16, .3], [.42, .05, .06], [.8, .8, .78], [.15, .2, .18], [.5, .45, .38], [.02, .03, .04], [.7, .72, .74]];
const BERNMOBIL = [.78, .06, .1];

export function createLife(ctx, city, { tier }) {
  const U = city.uniforms;
  const group = new THREE.Group(); city.group.add(group);
  const budget = tier === 'hoch' ? { car: 240, ped: 360 } : tier === 'ausgewogen' ? { car: 150, ped: 220 } : { car: 70, ped: 90 };
  const key = p => Math.round(p[0]) + ',' + Math.round(p[1]);

  /* ---------- Fahrspuren aus dem Strassennetz ---------- */
  function mkLane(pts, hf, extra) {
    const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, acc, len: acc[acc.length - 1], hf, cars: [], ...extra };
  }
  const offsetLine = (g, off) => g.map((p, i) => { const a = g[Math.max(0, i - 1)], b = g[Math.min(g.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + (b[1] - a[1]) / L * off, p[1] - (b[0] - a[0]) / L * off]; });
  const lanes = [], starts = new Map();
  city.graphs.road.forEach(r => {
    if (r.g.length < 2) return;
    const off = r.w >= 7 ? r.w / 4 : r.w * .22;                    /* Rechtsverkehr: Spurmitte rechts der Achse */
    const fw = mkLane(offsetLine(r.g, off), r.hf, { v: r.speed / 3.6, cls: r.cls, bus: r.bus, restricted: r.restricted, from: key(r.g[0]), to: key(r.g[r.g.length - 1]), rid: lanes.length });
    lanes.push(fw);
    if (!r.oneway) { const rg = r.g.slice().reverse(); lanes.push(mkLane(offsetLine(rg, off), r.hf, { v: r.speed / 3.6, cls: r.cls, bus: r.bus, restricted: r.restricted, from: key(rg[0]), to: key(rg[rg.length - 1]), rid: fw.rid })); }
  });
  lanes.forEach(l => (starts.get(l.from) || starts.set(l.from, []).get(l.from)).push(l));
  /* Ampeln: Haltelinie je Spur, wenn eine Ampel nahe der Spur liegt */
  const sigs = city.graphs.signals || [];
  lanes.forEach(l => { l.stops = []; sigs.forEach((s, i) => { for (let k = 1; k < l.pts.length; k++) { const d = segDist(s, l.pts[k - 1], l.pts[k]); if (d.d < 9) { l.stops.push({ s: Math.max(0, l.acc[k - 1] + d.t * (l.acc[k] - l.acc[k - 1]) - 7), i }); break; } } }); });

  const trams = [];
  (city.graphs.tram || []).forEach(t => { if (!t.tunnel && t.g.length > 1) { const a = mkLane(t.g, t.hf, { v: 8.5, from: key(t.g[0]), to: key(t.g[t.g.length - 1]) }); trams.push(a); const b = mkLane(t.g.slice().reverse(), t.hf, { v: 8.5, from: key(t.g[t.g.length - 1]), to: key(t.g[0]) }); trams.push(b); } });
  const tramStarts = new Map(); trams.forEach(l => (tramStarts.get(l.from) || tramStarts.set(l.from, []).get(l.from)).push(l));
  const walks = [];
  city.graphs.foot.forEach(f => { if (f.g.length < 2) return; const g = f.side ? offsetLine(f.g, f.side) : f.g; walks.push(mkLane(g, f.hf, {})); if (f.side) walks.push(mkLane(offsetLine(f.g, -f.side), f.hf, {})); });
  walks.forEach(w => { w.from = key(w.pts[0]); w.to = key(w.pts[w.pts.length - 1]); });
  const walkStarts = new Map(); walks.forEach(l => { [l.from, l.to].forEach(k => (walkStarts.get(k) || walkStarts.set(k, []).get(k)).push(l)); });

  /* ---------- Instanzen ---------- */
  const kinds = ['limousine', 'kompakt', 'suv', 'lieferwagen', 'lastwagen', 'bus', 'tram'];
  const meshes = {};
  const cap = { limousine: budget.car * .34, kompakt: budget.car * .34, suv: budget.car * .2, lieferwagen: budget.car * .08, lastwagen: budget.car * .03, bus: 14, tram: 10 };
  kinds.forEach(k => { const g = ctx.trackGeometry(vehicleGeometry(k)); const n = Math.max(1, Math.round(cap[k]));
    const brake = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aBrake', brake);
    const m = new THREE.InstancedMesh(g, vehicleMaterial(U, k), n); m.count = 0; m.castShadow = true; m.frustumCulled = false; m.userData.brake = brake;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); meshes[k] = m; group.add(m); });
  const pg = ctx.trackGeometry(personGeometry());
  const look = new THREE.InstancedBufferAttribute(new Float32Array(budget.ped * 4), 4), walkA = new THREE.InstancedBufferAttribute(new Float32Array(budget.ped * 2), 2);
  pg.setAttribute('aLook', look); pg.setAttribute('aWalk', walkA);
  const people = new THREE.InstancedMesh(pg, personMaterial(U), budget.ped); people.count = 0; people.castShadow = true; people.frustumCulled = false; group.add(people);

  const cars = [], peds = [], tramsOn = [];
  let rnd = 12345; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  let focus = [0, 0], radius = 900;
  const near = l => { const p = l.pts[Math.floor(l.pts.length / 2)]; return Math.hypot(p[0] - focus[0], p[1] - focus[1]) < radius; };
  function spawnCar(kind) {
    const ok = (l, k) => !l.restricted || k === 'bus' || k === 'lieferwagen';
    const pool = lanes.filter(l => near(l) && ok(l, kind) && (kind === 'bus' ? l.bus : kind === 'lastwagen' ? l.cls !== 'residential' && l.cls !== 'service' && l.cls !== 'living_street' : true) && l.len > 25);
    if (!pool.length) return null;
    const l = pool[Math.floor(rand() * pool.length)], T = VEHICLE_TYPES[kind];
    const s = rand() * l.len; if (l.cars.some(c => Math.abs(c.s - s) < 14)) return null;
    const c = { kind, lane: l, s, v: l.v * .6, len: T.L, color: kind === 'bus' ? BERNMOBIL : kind === 'lastwagen' ? [.9, .9, .88] : PAINT[Math.floor(rand() * PAINT.length)], brake: 0 };
    l.cars.push(c); return c;
  }
  function spawnTram() {
    const pool = trams.filter(near); if (!pool.length) return null;
    const l = pool[Math.floor(rand() * pool.length)]; return { kind: 'tram', lane: l, s: rand() * l.len, v: 0, len: 31, color: BERNMOBIL, dwell: 0, brake: 0, nextStop: 120 + rand() * 300 };
  }
  function spawnPed() {
    const pool = walks.filter(w => near(w) && w.len > 8); if (!pool.length) return null;
    const l = pool[Math.floor(rand() * pool.length)];
    return { lane: l, s: rand() * l.len, dir: rand() < .5 ? 1 : -1, v: 1.15 + rand() * .45, h: 1.58 + rand() * .32, look: [rand(), rand(), rand(), rand() * .8], phase: rand() };
  }
  function at(l, s) {
    s = Math.max(0, Math.min(l.len, s));
    let i = 1; while (i < l.acc.length - 1 && l.acc[i] < s) i++;
    const a = l.pts[i - 1], b = l.pts[i], k = (s - l.acc[i - 1]) / ((l.acc[i] - l.acc[i - 1]) || 1);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, b[0] - a[0], b[1] - a[1]];
  }
  function nextLane(l, map, avoid, kind) {
    const opts = (map.get(l.to) || []).filter(n => n !== l && n.rid !== l.rid && n !== avoid && (!kind || !n.restricted || kind === 'bus' || kind === 'lieferwagen'));
    return opts.length ? opts[Math.floor(rand() * opts.length)] : null;
  }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), Zax = new THREE.Vector3(0, 0, 1), C = new THREE.Color();
  function poseVehicle(c, out) {
    const half = c.len * .36, f = at(c.lane, c.s + half), r = at(c.lane, c.s - half), mid = at(c.lane, c.s);
    const hf = c.lane.hf, hF = hf(f[0], f[1]), hR = hf(r[0], r[1]);
    const dx = f[0] - r[0], dy = f[1] - r[1], L = Math.hypot(dx, dy) || 1;
    Q.setFromAxisAngle(Y, Math.atan2(dy, dx)); Q2.setFromAxisAngle(Zax, Math.atan((hF - hR) / L)); Q.multiply(Q2);
    V.set(mid[0], (hF + hR) / 2 + .02, -mid[1]); M.compose(V, Q, S); out.setMatrixAt(out.count, M);
    out.setColorAt(out.count, C.setRGB(...c.color)); out.userData.brake.array[out.count] = c.brake; out.count++;
  }
  let hour = 12, density = 1, last = 0;
  const stats = { fahrzeuge: 0, trams: 0, busse: 0, personen: 0 };

  return {
    name: 'leben', group, stats, status: 'SIMULATION',
    setFocus(x, y, r) { focus = [x, y]; radius = r; },
    /** ein simuliertes Fahrzeug nahe einem Ort (für Fahrzeug- und Verfolgerkamera) */
    pick(lat, lon) {
      const [px, py] = city.local(lat, lon); let best = null, bd = 1e9;
      cars.forEach(c => { if (c.kind === 'lastwagen') return; const q = at(c.lane, c.s), d = Math.hypot(q[0] - px, q[1] - py); if (d < bd) { bd = d; best = c; } });
      if (!best) return null; const c = best;
      return { kind: c.kind, pose: () => { if (!cars.includes(c)) return null; const f = at(c.lane, c.s + 2), r = at(c.lane, c.s - 2), m = at(c.lane, c.s); const [la, lo] = city.geo(m[0], m[1]);
        return { lat: la, lon: lo, h: c.lane.hf(m[0], m[1]), heading: Math.atan2(f[0] - r[0], f[1] - r[1]) * 180 / Math.PI }; } };
    },
    update(c) {
      const show = c.alt < 2500 && city.group.visible; group.visible = show; if (!show) return;
      const dt = Math.min(.1, c.dt || .016);
      hour = c.time.getHours() + c.time.getMinutes() / 60;
      density = hour < 5 ? .15 : hour < 6.5 ? .4 : hour < 9 ? 1 : hour < 16 ? .8 : hour < 19 ? 1 : hour < 22 ? .55 : .3;
      const perf = c.perf || 1;
      /* Fokus: Kameraziel in Stadtkoordinaten */
      const p = city.local(c.view.lat, c.view.lon); this.setFocus(p[0], p[1], Math.min(1400, Math.max(350, c.view.range * 2.2)));
      /* Anzahl anpassen (langsam), weit entfernte ersetzen */
      const now = performance.now();
      if (now - last > 400) { last = now;
        const want = Math.round(budget.car * density * perf), wantPed = Math.round(budget.ped * (hour < 6 ? .1 : hour > 21 ? .35 : 1) * perf);
        for (let i = cars.length - 1; i >= 0; i--) { const q = at(cars[i].lane, cars[i].s); if (Math.hypot(q[0] - focus[0], q[1] - focus[1]) > radius * 1.25) { const l = cars[i].lane; l.cars.splice(l.cars.indexOf(cars[i]), 1); cars.splice(i, 1); } }
        for (let i = peds.length - 1; i >= 0; i--) { const q = at(peds[i].lane, peds[i].s); if (Math.hypot(q[0] - focus[0], q[1] - focus[1]) > radius * 1.2) peds.splice(i, 1); }
        for (let i = tramsOn.length - 1; i >= 0; i--) { const q = at(tramsOn[i].lane, tramsOn[i].s); if (Math.hypot(q[0] - focus[0], q[1] - focus[1]) > radius * 1.4) tramsOn.splice(i, 1); }
        for (let k = 0; k < 12 && cars.length < want; k++) { const r = rand(), kind = r < .34 ? 'limousine' : r < .68 ? 'kompakt' : r < .87 ? 'suv' : r < .955 ? 'lieferwagen' : r < .975 ? 'lastwagen' : 'bus';
          if (cars.filter(x => x.kind === kind).length >= meshes[kind].instanceMatrix.count) continue; const n = spawnCar(kind); n && cars.push(n); }
        while (cars.length > want) { const x = cars.pop(); x.lane.cars.splice(x.lane.cars.indexOf(x), 1); }
        for (let k = 0; k < 4 && tramsOn.length < Math.min(meshes.tram.instanceMatrix.count, Math.ceil(trams.length / 40) + 2) && hour > 5.2; k++) { const t = spawnTram(); t && tramsOn.push(t); }
        for (let k = 0; k < 20 && peds.length < wantPed; k++) { const n = spawnPed(); n && peds.push(n); }
        peds.length = Math.min(peds.length, wantPed);
      }
      /* Fahrdynamik: Wunschgeschwindigkeit, Abstand zum Vordermann, Ampeln */
      lanes.forEach(l => l.cars.length > 1 && l.cars.sort((a, b) => a.s - b.s));
      const t = performance.now();
      for (const v of cars.slice()) {
        const l = v.lane, i = l.cars.indexOf(v), lead = l.cars[i + 1];
        let gap = lead ? lead.s - lead.len / 2 - (v.s + v.len / 2) : 1e9;
        if (!lead) { const nx = v.next || (v.next = nextLane(l, starts, null, v.kind)); if (nx && nx.cars[0]) gap = l.len - v.s + nx.cars[0].s - v.len / 2 - nx.cars[0].len / 2; }
        for (const st of l.stops) { if (st.s > v.s + v.len / 2 - .5 && st.s - v.s < 60) { const s2 = city.signalState(st.i, t); if (s2 !== 0) { gap = Math.min(gap, st.s - v.s - v.len / 2); } } }
        const vmax = l.v * (v.kind === 'bus' || v.kind === 'lastwagen' ? .85 : 1) * (U.wet.value > .5 ? .85 : 1);
        const safe = Math.max(0, (gap - 2.2) / 1.4);
        const target = Math.min(vmax, safe), acc = target > v.v ? 1.6 : -4.5;
        const old = v.v; v.v = Math.max(0, acc > 0 ? Math.min(target, v.v + acc * dt) : Math.max(target, v.v + acc * dt)); v.brake = v.v < old - .02 || v.v < .2 ? 1 : 0;
        v.s += v.v * dt;
        if (v.s > l.len) { const nx = v.next || nextLane(l, starts, null, v.kind); l.cars.splice(i, 1); if (nx) { v.s -= l.len; v.lane = nx; v.next = null; nx.cars.unshift(v); } else { cars.splice(cars.indexOf(v), 1); } }
      }
      for (const v of tramsOn.slice()) {
        if (v.dwell > 0) { v.dwell -= dt; v.brake = 1; continue; }
        v.nextStop -= v.v * dt; const target = v.nextStop < 40 ? Math.max(1, v.nextStop / 5) : v.lane.v;
        v.v += Math.sign(target - v.v) * Math.min(Math.abs(target - v.v), (target > v.v ? 1 : 1.4) * dt); v.brake = target < v.v ? 1 : 0; v.s += v.v * dt;
        if (v.nextStop <= 0) { v.dwell = 18; v.v = 0; v.nextStop = 350 + rand() * 250; }
        if (v.s > v.lane.len) { const nx = nextLane(v.lane, tramStarts); if (nx) { v.s -= v.lane.len; v.lane = nx; } else { v.lane = { ...v.lane }; tramsOn.splice(tramsOn.indexOf(v), 1); } }
      }
      for (const pd of peds) {
        pd.s += pd.v * pd.dir * dt;
        if (pd.s < 0 || pd.s > pd.lane.len) { const endKey = pd.s < 0 ? pd.lane.from : pd.lane.to, opts = (walkStarts.get(endKey) || []).filter(w => w !== pd.lane);
          if (opts.length) { const w = opts[Math.floor(rand() * opts.length)]; pd.dir = w.from === endKey ? 1 : -1; pd.s = pd.dir > 0 ? 0 : w.len; pd.lane = w; } else { pd.dir *= -1; pd.s = Math.max(0, Math.min(pd.lane.len, pd.s)); } }
      }
      /* Instanzen schreiben */
      kinds.forEach(k => meshes[k].count = 0);
      cars.forEach(v => poseVehicle(v, meshes[v.kind]));
      tramsOn.forEach(v => poseVehicle(v, meshes.tram));
      kinds.forEach(k => { const m = meshes[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.userData.brake.needsUpdate = true; });
      people.count = 0;
      for (const pd of peds) { if (people.count >= budget.ped) break;
        const q = at(pd.lane, pd.s), dx = q[2] * pd.dir, dy = q[3] * pd.dir, side = (pd.phase - .5) * 1.4, L = Math.hypot(dx, dy) || 1;
        const x = q[0] + dy / L * side, y = q[1] - dx / L * side;
        Q.setFromAxisAngle(Y, Math.atan2(dx, -dy)); V.set(x, pd.lane.hf(x, y) + .01, -y); S.set(pd.h, pd.h, pd.h); M.compose(V, Q, S); people.setMatrixAt(people.count, M);
        look.setXYZW(people.count, ...pd.look); walkA.setXY(people.count, pd.v / pd.h * .9, pd.phase); people.count++; }
      S.set(1, 1, 1);
      people.instanceMatrix.needsUpdate = true; look.needsUpdate = true; walkA.needsUpdate = true;
      stats.fahrzeuge = cars.length; stats.busse = cars.filter(v => v.kind === 'bus').length; stats.trams = tramsOn.length; stats.personen = people.count;
    },
    dispose() { ctx.freeObject(group); },
  };
}
function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return { d: Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]), t }; }
